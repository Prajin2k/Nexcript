/**
 * Safe unique index migration script for Chat.fileId.
 * Defaults to --dry-run (read-only). Pass --execute only after explicit approval.
 *
 * Usage:
 *   node scripts/createChatUniqueIndex.js --dry-run
 *   node scripts/createChatUniqueIndex.js --execute
 */
import mongoose from "mongoose";
import { env } from "../config/env.js";
import Chat from "../models/Chat.js";

const execute = process.argv.includes("--execute");

const main = async () => {
  if (!env.MONGO_URI) {
    console.error("MONGO_URI is required.");
    process.exit(1);
  }

  await mongoose.connect(env.MONGO_URI);

  const duplicates = await Chat.aggregate([
    { $group: { _id: "$fileId", count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]);

  if (duplicates.length > 0) {
    console.error(
      `ABORTED: Found ${duplicates.length} duplicate Chat.fileId group(s). Resolve duplicates before creating unique index.`
    );
    await mongoose.disconnect();
    process.exit(1);
  }

  if (!execute) {
    console.log(
      JSON.stringify({
        mode: "dry-run",
        duplicatesFound: 0,
        action: "Ready to create unique index { fileId: 1 } on chats collection.",
      })
    );
    await mongoose.disconnect();
    return;
  }

  await Chat.collection.createIndex(
    { fileId: 1 },
    { unique: true, name: "uniq_chat_fileId" }
  );

  console.log(
    JSON.stringify({
      mode: "execute",
      indexCreated: "uniq_chat_fileId",
      unique: true,
    })
  );

  await mongoose.disconnect();
};

main().catch(async (err) => {
  console.error("Index migration failed:", err.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
