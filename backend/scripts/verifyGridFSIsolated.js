import crypto from "crypto";
import fs from "fs";
import os from "os";
import path from "path";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import {
  uploadFileToStorage,
  fileExistsInStorage,
  getFileMetadata,
  openFileReadStream,
  deleteFileFromStorage,
} from "../services/storageService.js";

const buildIsolatedTestUri = (baseUri) => {
  const url = new URL(baseUri);
  url.pathname = "/ai_research_gridfs_test";
  return url.toString();
};

const run = async () => {
  const testUri = buildIsolatedTestUri(env.MONGO_URI);
  await mongoose.connect(testUri);

  const dbName = mongoose.connection.db.databaseName;
  if (dbName === "test") {
    throw new Error("Safety check aborted: refusing to run against main 'test' database.");
  }

  const tmp = path.join(os.tmpdir(), `gridfs-smoke-${Date.now()}.pdf`);
  const payload = Buffer.from("%PDF-1.4\n%GridFS synthetic integration test\n");
  fs.writeFileSync(tmp, payload);
  const expectedHash = crypto.createHash("sha256").update(payload).digest("hex");

  try {
    const stored = await uploadFileToStorage({
      localPath: tmp,
      filename: "gridfs-smoke.pdf",
      contentType: "application/pdf",
      metadata: { test: true },
    });

    const exists = await fileExistsInStorage(stored);
    const meta = await getFileMetadata(stored);
    const chunks = [];
    for await (const chunk of openFileReadStream(stored)) {
      chunks.push(chunk);
    }
    const actualHash = crypto
      .createHash("sha256")
      .update(Buffer.concat(chunks))
      .digest("hex");

    await deleteFileFromStorage(stored);
    const existsAfterDelete = await fileExistsInStorage(stored);

    console.log(
      JSON.stringify(
        {
          dbName,
          isolatedFromMainDb: dbName !== "test",
          exists,
          sizeMatch: meta?.length === payload.length,
          hashMatch: expectedHash === actualHash,
          existsAfterDelete,
        },
        null,
        2
      )
    );

    if (!exists || meta?.length !== payload.length || expectedHash !== actualHash || existsAfterDelete) {
      process.exitCode = 1;
    }
  } finally {
    if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
};

run().catch(async (err) => {
  console.error("GridFS isolated verification failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
