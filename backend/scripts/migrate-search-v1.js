import "dotenv/config";
import mongoose from "mongoose";
import { pathToFileURL } from "node:url";
import Upload from "../models/Upload.js";
import Chunk from "../models/Chunk.js";
import { queueIndex } from "../rag/indexing.js";
import { closeQueue } from "../config/queue.js";
import { setting } from "../utils/concurrency.js";
export async function migrateSearch(apply = false, enqueue = false) {
  if (apply) {
    await Upload.createIndexes();
    await Chunk.createIndexes();
  }
  const filter = {
    revision: { $exists: false },
    "work.key": { $exists: false },
    "processing.state": { $nin: ["running", "queued", "failed", "cancelled"] },
    extractedText: { $gt: "" },
  };
  const candidates = await Upload.find(filter)
    .select("user")
    .sort({ _id: 1 })
    .limit(setting("MIGRATION_LIMIT", 10, 50))
    .lean();
  let queued = 0;
  if (apply && enqueue)
    for (const { _id, user } of candidates) {
      await queueIndex({ _id, user, revision: { $exists: false } });
      queued++;
    }
  return { apply, eligibleInWindow: candidates.length, queued };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      autoIndex: false,
      autoCreate: false,
    });
    console.log(
      await migrateSearch(
        process.argv[2] === "--apply",
        process.argv[3] === "--enqueue",
      ),
    );
  } catch {
    console.error(
      "Search migration stopped. Check capacity and database setup.",
    );
    process.exitCode = 1;
  } finally {
    await closeQueue();
    await mongoose.disconnect();
  }
}
