/**
 * Read-only duplicate detection script for Chat.fileId.
 * Run before applying a unique index on Chat.fileId in production.
 *
 * Usage:
 *   node scripts/checkDuplicateChats.js
 */
import mongoose from "mongoose";
import { env } from "../config/env.js";
import Chat from "../models/Chat.js";

const main = async () => {
  if (!env.MONGO_URI) {
    console.error("MONGO_URI is required.");
    process.exit(1);
  }

  await mongoose.connect(env.MONGO_URI);

  const duplicates = await Chat.aggregate([
    {
      $group: {
        _id: "$fileId",
        count: { $sum: 1 },
        chatIds: { $push: "$_id" },
      },
    },
    { $match: { count: { $gt: 1 } } },
    { $sort: { count: -1 } },
  ]);

  console.log(
    JSON.stringify(
      {
        duplicateFileIdsCount: duplicates.length,
        duplicates: duplicates.map((d) => ({
          fileId: String(d._id),
          count: d.count,
          chatIds: d.chatIds.map(String),
        })),
        safeToCreateUniqueIndex: duplicates.length === 0,
      },
      null,
      2
    )
  );

  await mongoose.disconnect();
};

main().catch(async (err) => {
  console.error("Duplicate check failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
