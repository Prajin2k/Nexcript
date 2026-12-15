/**
 * Non-destructive, idempotent, resumable migration script: local backend/uploads -> MongoDB GridFS.
 * Defaults to --dry-run. Pass --execute explicitly after manual approval.
 *
 * Usage:
 *   node scripts/migrateUploadsToGridFS.js --dry-run
 *   node scripts/migrateUploadsToGridFS.js --execute
 */
import crypto from "crypto";
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import { fileURLToPath } from "url";

import { env } from "../config/env.js";
import Upload from "../models/Upload.js";
import { resolveSafeUploadPath } from "../utils/safePath.js";
import {
  uploadFileToStorage,
  fileExistsInStorage,
  getFileMetadata,
  openFileReadStream,
  deleteFileFromStorage,
} from "../services/storageService.js";

const hashFile = (filePath) =>
  new Promise((resolve, reject) => {
    const hash = crypto.createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
    stream.on("error", reject);
  });

const hashStream = async (stream) => {
  const hash = crypto.createHash("sha256");
  for await (const chunk of stream) {
    hash.update(chunk);
  }
  return hash.digest("hex");
};

const CONTENT_TYPES = {
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

export const runMigration = async ({ execute = false } = {}) => {
  const uploads = await Upload.find({}).sort({ createdAt: 1 });

  const summary = {
    mode: execute ? "execute" : "dry-run",
    totalRecords: uploads.length,
    alreadyMigrated: 0,
    migrated: 0,
    missingLocalFile: 0,
    failed: 0,
    errors: [],
  };

  for (const doc of uploads) {
    // Idempotency check: skip already migrated GridFS docs that exist
    if (doc.storageBackend === "gridfs" && doc.storageId) {
      const exists = await fileExistsInStorage(doc);
      if (exists) {
        summary.alreadyMigrated += 1;
        continue;
      }
    }

    const safePath = resolveSafeUploadPath(doc.fileUrl);
    if (!safePath || !fs.existsSync(safePath)) {
      summary.missingLocalFile += 1;
      continue;
    }

    if (!execute) {
      summary.migrated += 1;
      continue;
    }

    try {
      const ext = path.extname(safePath).toLowerCase();
      const contentType =
        doc.mimeType || CONTENT_TYPES[ext] || "application/octet-stream";
      const localSize = fs.statSync(safePath).size;

      const stored = await uploadFileToStorage({
        localPath: safePath,
        filename: doc.title || path.basename(safePath),
        contentType,
        metadata: {
          uploadDocId: String(doc._id),
          userId: String(doc.user),
          migratedFromLocal: true,
        },
      });

      // Verify uploaded object integrity (size + SHA-256) before updating DB reference
      const expectedHash = await hashFile(safePath);
      const gridDoc = { storageBackend: "gridfs", storageId: stored.storageId };
      const meta = await getFileMetadata(gridDoc);
      const actualHash = await hashStream(openFileReadStream(gridDoc));

      if (!meta || meta.length !== localSize || actualHash !== expectedHash) {
        await deleteFileFromStorage(gridDoc).catch(() => {});
        throw new Error(
          `SHA-256 integrity check failed for ${doc._id} (expected ${localSize}B/${expectedHash.slice(0, 8)}, got ${meta?.length}B/${actualHash.slice(0, 8)})`
        );
      }

      doc.storageBackend = "gridfs";
      doc.storageId = stored.storageId;
      doc.fileUrl = stored.fileUrl;
      doc.mimeType = contentType;
      doc.sizeBytes = stored.sizeBytes;
      await doc.save();

      // Original local file is intentionally preserved as backup
      summary.migrated += 1;
    } catch (error) {
      summary.failed += 1;
      summary.errors.push({ id: String(doc._id), message: error.message });
    }
  }

  return summary;
};

const __filename = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const execute = process.argv.includes("--execute");

  if (!env.MONGO_URI) {
    console.error("MONGO_URI is required.");
    process.exit(1);
  }

  mongoose
    .connect(env.MONGO_URI)
    .then(async () => {
      const summary = await runMigration({ execute });
      console.log(JSON.stringify(summary, null, 2));
      await mongoose.disconnect();
    })
    .catch(async (err) => {
      console.error("Migration script failed:", err.message);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    });
}
