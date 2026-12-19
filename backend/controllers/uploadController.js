import { enabled } from "../config/queue.js";
import { digest, schedule, active } from "../services/jobs.js";
import path from "path";
import Upload from "../models/Upload.js";
import { env } from "../config/env.js";
import { extractPDFText } from "../services/pdfService.js";
import { extractImageText } from "../services/ocrService.js";
import {
  uploadFileToStorage,
  fileExistsInStorage,
  openFileReadStream,
  deleteFileFromStorage,
} from "../services/storageService.js";
import {
  detectFileTypeBySignature,
  safeUnlink,
} from "../utils/fileValidation.js";
import { normalizeUploadPath } from "../utils/safePath.js";
import { findOwnedUpload } from "../utils/authz.js";

const CONTENT_TYPES = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

export const uploadPDF = async (req, res) => {
  const file = req.file;

  if (!file) {
    return res.status(400).json({
      message: "Please select a PDF or image file to upload.",
    });
  }

  let storedObject = null,
    hash;
  const duplicate = async () => {
    const existing = await Upload.findOne({
      user: req.user._id,
      digest: hash,
    }).select("title processing");
    if (!existing) return false;
    safeUnlink(file.path);
    res
      .status(active.includes(existing.processing?.state) ? 202 : 200)
      .json({
        upload: existing,
        duplicate: true,
        warning: "Already uploaded. Opening your existing document.",
      });
    return true;
  };

  try {
    // Verify actual file signature (magic bytes), not just client-supplied MIME header
    const detectedType = detectFileTypeBySignature(file.path);

    if (!detectedType) {
      safeUnlink(file.path);
      return res.status(400).json({
        message:
          "Invalid or unsupported file signature. Only valid PDF, PNG, JPG, and JPEG files are allowed.",
      });
    }

    hash = await digest(file.path);
    if (await duplicate()) return;
    const background = enabled();
    const processing = {
      startedAt: new Date(),
      ocr: detectedType === "image",
      warnings: [],
    };
    let extractedText = "";

    if (!background && detectedType === "pdf") {
      extractedText = await extractPDFText(
        file.path,
        processing,
        req.operationSignal,
      );
    } else if (!background && detectedType === "image") {
      extractedText = await extractImageText(file.path, req.operationSignal);
      processing.warnings.push(
        "Image text was read by OCR and may contain errors.",
      );
    }

    processing.characters = extractedText.length;
    processing.finishedAt = new Date();
    processing.state = !extractedText
      ? "empty"
      : processing.ocr
        ? "unknown"
        : processing.warnings.length
          ? "partial"
          : "complete";
    const ext = path.extname(file.originalname || "").toLowerCase();
    const contentType =
      CONTENT_TYPES[ext] || file.mimetype || "application/octet-stream";

    if (env.STORAGE_BACKEND === "gridfs") {
      storedObject = await uploadFileToStorage({
        localPath: file.path,
        filename: String(file.originalname || "Untitled").slice(0, 255),
        contentType,
        metadata: {
          userId: String(req.user._id),
          fileType: detectedType,
        },
      });
      // Remove temporary local file once persisted in GridFS
      safeUnlink(file.path);
    } else {
      storedObject = {
        storageBackend: "local",
        storageId: null,
        fileUrl: normalizeUploadPath(file.path),
        sizeBytes: file.size || null,
      };
    }

    const save = (data) =>
      Upload.create({
        digest: hash,
        title: String(file.originalname || "Untitled").slice(0, 255),
        fileUrl: storedObject.fileUrl,
        storageBackend: storedObject.storageBackend,
        storageId: storedObject.storageId,
        mimeType: contentType,
        sizeBytes: storedObject.sizeBytes,
        processing,
        extractedText,
        fileType: detectedType,
        user: req.user._id,
        ...data,
      });
    const upload = background
      ? await schedule("processing", save)
      : await save({});
    storedObject = null;
    if (background)
      return res
        .status(202)
        .json({
          upload: {
            _id: upload._id,
            title: upload.title,
            processing: upload.processing,
          },
          processingId: upload.processing.jobId,
          message: "Queued for processing.",
        });

    const responseMessage = extractedText
      ? "File Uploaded Successfully"
      : detectedType === "pdf"
        ? "File uploaded, but no selectable text was found (this may be a scanned/image-based PDF)."
        : "Image uploaded, but no readable text was detected.";

    return res.status(201).json({
      message: responseMessage,
      upload:{...upload.toObject(),digest:undefined},
      warning: extractedText ? processing.warnings.join(" ") : responseMessage,
    });
  } catch (error) {
    res.locals.failure = "processing";
    // Clean up local temp file
    safeUnlink(file.path);

    // Clean up orphaned GridFS object if DB write failed
    if (storedObject && storedObject.storageBackend === "gridfs") {
      await deleteFileFromStorage(storedObject).catch(() => {});
    }

    if (error.code === 11000 && hash && (await duplicate())) return;
    const statusCode = error.statusCode || 500;
    const message =
      statusCode === 504
        ? "Processing timed out. Try a smaller file."
        : statusCode === 503
          ? "Processing is busy. Please retry."
          : statusCode >= 500
            ? "Failed to process uploaded file."
            : error.message;

    return res.status(statusCode).json({ message });
  }
};

export const saveNotes = async (req, res) => {
  try {
    const { fileId, aiNotes } = req.body || {};

    if (typeof aiNotes !== "string") {
      return res.status(400).json({
        message: "Notes must be a valid string.",
      });
    }

    if (aiNotes.length > 50000) {
      return res.status(400).json({
        message: "Notes exceed maximum allowed length.",
      });
    }

    const upload = await findOwnedUpload(fileId, req.user._id, res, "aiNotes");
    if (!upload) return;

    upload.aiNotes = aiNotes;
    await upload.save();

    return res.status(200).json({
      message: "Notes Saved",
    });
  } catch {
    return res.status(500).json({
      message: "Failed to save notes.",
    });
  }
};

export const serveUploadedFile = async (req, res) => {
  try {
    const { id } = req.params;
    const isDownload = req.query.download === "1";

    const upload = await findOwnedUpload(
      id,
      req.user._id,
      res,
      "fileUrl storageId storageBackend mimeType title",
    );
    if (!upload) return;

    const exists = await fileExistsInStorage(upload);
    if (!exists) {
      return res.status(404).json({
        message: "Stored file could not be found.",
      });
    }

    const ext = path
      .extname(upload.title || upload.fileUrl || "")
      .toLowerCase();
    const contentType =
      upload.mimeType || CONTENT_TYPES[ext] || "application/octet-stream";
    const safeFilename = path
      .basename(upload.title || `document${ext}`)
      .replace(/["\r\n]/g, "_");

    res.setHeader("Content-Type", contentType);
    res.setHeader(
      "Content-Disposition",
      `${isDownload ? "attachment" : "inline"}; filename="${safeFilename}"`,
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, max-age=300");

    const stream = openFileReadStream(upload);
    stream.on("error", () => {
      if (!res.headersSent) {
        res.status(500).json({ message: "Failed to read file." });
      } else {
        res.destroy();
      }
    });
    stream.pipe(res);
  } catch {
    return res.status(500).json({
      message: "Failed to retrieve document.",
    });
  }
};
