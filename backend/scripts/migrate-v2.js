import mongoose from "mongoose";
import { pathToFileURL } from "node:url";
import { env } from "../config/env.js";
import Chat from "../models/Chat.js";
import Upload from "../models/Upload.js";
import QuizResult from "../models/QuizResult.js";
import { Conversation, Message } from "../models/Conversation.js";
import { Revocation } from "../services/session.js";
import { writeConversation } from "../services/conversations.js";

export async function migrate(apply = false) {
  const counts = { apply, candidates: 0, copied: 0, missing: 0 };
  if (apply) {
    for (const model of [Conversation, Message, Revocation, QuizResult])
      await model.createIndexes();
  }
  const cursor = Chat.aggregate([{ $group: { _id: "$fileId" } }]).cursor({
    batchSize: 50,
  });
  for await (const { _id } of cursor) {
    const upload = await Upload.findById(_id).select("user createdAt").lean();
    if (!upload) {
      counts.missing++;
      continue;
    }
    if (await Conversation.exists({ _id })) continue;
    counts.candidates++;
    if (apply && (await writeConversation(upload))) counts.copied++;
  }
  return counts;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const apply = process.argv.length === 3 && process.argv[2] === "--apply";
    await mongoose.connect(env.MONGO_URI, {
      autoIndex: false,
      autoCreate: false,
    });
    console.log(JSON.stringify(await migrate(apply)));
  } catch {
    console.error(
      "Migration stopped. Check connection, indexes and transaction support before retrying.",
    );
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
