import Run from "../models/Research.js";
import {studyModels} from "../models/Study.js";
import Chunk from "../models/Chunk.js";
import mongoose from "mongoose";
import QuizResult from "../models/QuizResult.js";
import Chat from "../models/Chat.js";
import Upload from "../models/Upload.js";
import { Conversation, Message } from "../models/Conversation.js";
import { bounds } from "./pagination.js";

function legacy(fileId) {
  return [
    { $match: { fileId } },
    { $sort: { createdAt: 1, _id: 1 } },
    { $unwind: "$messages" },
    { $replaceWith: "$messages" },
  ];
}

// Serialize migration, appends and deletion on the owned upload. Never call the provider in a transaction.
export async function writeConversation(upload, turn) {
  const { _id, user } = upload;
  return mongoose.connection.transaction(async (session) => {
    const lock = await Upload.updateOne(
      {
        _id,
        user,
        ...(turn?.mode === "grounded" ? { revision: upload.revision } : {}),
      },
      { $inc: { chatRevision: 1 } },
      { session, timestamps: false },
    );
    if (!lock.matchedCount)
      throw Object.assign(new Error("Document not found."), {
        statusCode: 404,
      });
    upload.signal?.throwIfAborted();
    const cid = upload.thread || _id;
    let thread = await Conversation.findOne(
      upload.thread ? { _id: cid, file: _id, user } : { _id, user },
      null,
      { session },
    );
    if (upload.thread && !thread)
      throw Object.assign(Error("Session unavailable"), { statusCode: 404 });
    const fresh = !thread;
    if (!thread) {
      thread = new Conversation({ _id, user, createdAt: upload.createdAt });
      const stream = Chat.aggregate(legacy(_id))
        .session(session)
        .cursor({ batchSize: 100 });
      let batch = [];
      for await (const { sender, text } of stream) {
        batch.push({
          conversation: cid,
          user,
          sender,
          text,
          position: thread.count++,
        });
        if (batch.length === 100) {
          await Message.insertMany(batch, { session });
          batch = [];
        }
      }
      if (batch.length) await Message.insertMany(batch, { session });
    }
    if (turn) {
      const { question, answer, requestId } = turn;
      if (requestId) {
        const old = await Message.findOne(
          { conversation: cid, user, requestId },
          null,
          { session },
        );
        if (old) {
          const prior = await Message.findOne(
            { conversation: cid, user, position: old.position - 1 },
            null,
            { session },
          );
          if (prior?.text !== question)
            throw Object.assign(new Error("Conflicting request."), {
              statusCode: 409,
            });
          return { answer: old.text, citations: old.citations, mode: old.mode };
        }
      }
      const common = { conversation: cid, user, createdAt: new Date() };
      await Message.insertMany(
        [
          {
            ...common,
            sender: "user",
            text: question,
            position: thread.count++,
          },
          {
            ...common,
            sender: "ai",
            text: answer,
            position: thread.count++,
            citations: turn.citations,
            mode: turn.mode,
            usage: turn.usage,
            requestId,
          },
        ],
        { session },
      );
    }
    if (fresh || turn) await thread.save({ session });
    return turn
      ? { answer: turn.answer, citations: turn.citations, mode: turn.mode }
      : fresh;
  });
}
export async function readMessages(upload, input) {
  const { _id, user } = upload;
  const { offset, limit } = bounds(input);
  const cid = upload.thread || _id;
  const thread = await Conversation.findOne(
    upload.thread ? { _id: cid, file: _id, user } : { _id, user },
  ).lean();
  if (upload.thread && !thread) return { items: [], total: 0 };
  if (thread) {
    const items = await Message.find({
      conversation: cid,
      user,
      position: { $gte: offset, $lt: offset + limit },
    })
      .select("sender text createdAt mode citations")
      .sort({ position: 1 })
      .limit(limit)
      .lean();
    return { items, total: thread.count };
  }
  const [result] = await Chat.aggregate([
    ...legacy(_id),
    {
      $facet: {
        items: [
          { $skip: offset },
          { $limit: limit },
          { $project: { sender: 1, text: 1 } },
        ],
        count: [{ $count: "n" }],
      },
    },
  ]);
  return { items: result.items, total: result.count[0]?.n ?? 0 };
}
export async function deleteRecords(upload) {
  const { _id, user } = upload;
  await mongoose.connection.transaction(async (session) => {
    const removed = await Upload.deleteOne({ _id, user }, { session });
    if (!removed.deletedCount) throw new Error("Document no longer available");
    for(const model of studyModels)await model.deleteMany({file:_id,user},{session});
    await Run.deleteMany({user,files:_id},{session});
    await Chunk.deleteMany({ file: _id, user }, { session });
    const ids = await Conversation.distinct("_id", { file: _id, user }).session(
      session,
    );
    await Message.deleteMany(
      { conversation: { $in: [_id, ...ids] }, user },
      { session },
    );
    await Conversation.deleteMany({ file: _id, user }, { session });
    await Conversation.deleteOne({ _id, user }, { session });
    await Chat.deleteMany({ fileId: _id }, { session });
    await QuizResult.deleteMany({ file: _id, user }, { session });
  });
}
