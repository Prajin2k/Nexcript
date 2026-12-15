import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { resolveSafeUploadPath, normalizeUploadPath } from "../utils/safePath.js";
import { safeUnlink } from "../utils/fileValidation.js";

const GRIDFS_BUCKET_NAME = "documents";

const getGridFSBucket = () => {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error("MongoDB connection is not ready for GridFS operations.");
  }
  return new mongoose.mongo.GridFSBucket(db, {
    bucketName: GRIDFS_BUCKET_NAME,
  });
};

const toObjectId = (id) => {
  if (!id) return null;
  if (id instanceof mongoose.Types.ObjectId) return id;
  return mongoose.isValidObjectId(id)
    ? new mongoose.Types.ObjectId(id)
    : null;
};

/**
 * Uploads a file from a local temporary path into MongoDB GridFS using streaming.
 * Returns { storageBackend, storageId, fileUrl, sizeBytes }.
 */
export const uploadFileToStorage = async ({
  localPath,
  filename,
  contentType,
  metadata = {},
}) => {
  const stat = fs.statSync(localPath);
  const bucket = getGridFSBucket();

  return new Promise((resolve, reject) => {
    const readStream = fs.createReadStream(localPath);
    const uploadStream = bucket.openUploadStream(filename, {
      contentType,
      metadata: {
        ...metadata,
        originalName: filename,
      },
    });

    readStream.on("error", (err) => {
      uploadStream.abort?.();
      reject(err);
    });

    uploadStream.on("error", reject);

    uploadStream.on("finish", () => {
      resolve({
        storageBackend: "gridfs",
        storageId: String(uploadStream.id),
        fileUrl: `gridfs://${uploadStream.id}`,
        sizeBytes: stat.size,
      });
    });

    readStream.pipe(uploadStream);
  });
};

/**
 * Checks whether a stored document exists in GridFS or local legacy storage.
 */
export const fileExistsInStorage = async (uploadDoc) => {
  if (!uploadDoc) return false;

  if (uploadDoc.storageBackend === "gridfs" && uploadDoc.storageId) {
    const oid = toObjectId(uploadDoc.storageId);
    if (!oid) return false;
    const bucket = getGridFSBucket();
    const files = await bucket.find({ _id: oid }).limit(1).toArray();
    return files.length > 0;
  }

  const safePath = resolveSafeUploadPath(uploadDoc.fileUrl);
  return Boolean(safePath && fs.existsSync(safePath));
};

/**
 * Retrieves storage metadata (size, contentType, filename).
 */
export const getFileMetadata = async (uploadDoc) => {
  if (!uploadDoc) return null;

  if (uploadDoc.storageBackend === "gridfs" && uploadDoc.storageId) {
    const oid = toObjectId(uploadDoc.storageId);
    if (!oid) return null;
    const bucket = getGridFSBucket();
    const files = await bucket.find({ _id: oid }).limit(1).toArray();
    if (files.length === 0) return null;
    return {
      backend: "gridfs",
      id: String(files[0]._id),
      filename: files[0].filename,
      contentType: files[0].contentType,
      length: files[0].length,
      uploadDate: files[0].uploadDate,
    };
  }

  const safePath = resolveSafeUploadPath(uploadDoc.fileUrl);
  if (!safePath || !fs.existsSync(safePath)) return null;
  const stat = fs.statSync(safePath);
  return {
    backend: "local",
    path: normalizeUploadPath(uploadDoc.fileUrl),
    filename: path.basename(safePath),
    contentType: uploadDoc.mimeType || null,
    length: stat.size,
    uploadDate: stat.mtime,
  };
};

/**
 * Opens a readable stream for either a GridFS object or a legacy local file.
 */
export const openFileReadStream = (uploadDoc) => {
  if (uploadDoc.storageBackend === "gridfs" && uploadDoc.storageId) {
    const oid = toObjectId(uploadDoc.storageId);
    if (!oid) {
      throw new Error("Invalid GridFS storage identifier.");
    }
    const bucket = getGridFSBucket();
    return bucket.openDownloadStream(oid);
  }

  const safePath = resolveSafeUploadPath(uploadDoc.fileUrl);
  if (!safePath || !fs.existsSync(safePath)) {
    throw new Error("Stored file could not be found.");
  }
  return fs.createReadStream(safePath);
};

/**
 * Deletes a file from GridFS or legacy local storage safely.
 */
export const deleteFileFromStorage = async (uploadDoc) => {
  if (!uploadDoc) return;

  if (uploadDoc.storageBackend === "gridfs" && uploadDoc.storageId) {
    const oid = toObjectId(uploadDoc.storageId);
    if (!oid) return;
    const bucket = getGridFSBucket();
    try {
      await bucket.delete(oid);
    } catch (err) {
      // Ignore missing-file errors during cleanup
      if (!String(err.message || "").toLowerCase().includes("file not found")) {
        throw err;
      }
    }
    return;
  }

  const safePath = resolveSafeUploadPath(uploadDoc.fileUrl);
  if (safePath) {
    safeUnlink(safePath);
  }
};

export { GRIDFS_BUCKET_NAME };
