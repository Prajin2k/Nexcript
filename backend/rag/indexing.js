import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import Chunk from "../models/Chunk.js";
import Upload from "../models/Upload.js";
import { embed, model } from "./embeddings.js";
import { hash, split, version } from "./chunks.js";
import { schedule, fail } from "../services/jobs.js";
export const atlas = () => process.env.VECTOR_SEARCH === "atlas";
export async function queueIndex(filter) {
  if (!model()) throw fail(503, "Indexing disabled.");
  return schedule("indexing", (data) =>
    Upload.findOneAndUpdate(
      {
        ...filter,
        "work.key": { $exists: false },
        "processing.state": {
          $nin: ["running", "queued", "failed", "cancelled"],
        },
        extractedText: { $gt: "" },
      },
      { $set: data },
      { returnDocument: "after", projection: "work user indexing" },
    ),
  );
}
export function nextIndex(slot) {
  const key = randomUUID();
  return {
    work: { slot, key, attempts: 0, kind: "indexing" },
    indexing: { state: "queued", stage: "queued", jobId: key },
  };
}
export async function indexDocument(doc, signal, progress, match) {
  const scope = { file: doc._id, user: doc.user };
  const chunks = split(doc);
  if (!chunks.length || !model()) throw fail(400, "No content");
  const revision = hash(
    [
      doc.user,
      doc._id,
      version(),
      model(),
      ...chunks.map((c) => c.hash + "-" + c.page),
    ].join("|"),
  );
  const base = { ...scope, revision, model: model(), version: version() };
  let reused = 0;
  for (let i = 0; i < chunks.length; i += 8) {
    signal.throwIfAborted();
    const batch = chunks.slice(i, i + 8);
    const prior = await Chunk.find({
      ...scope,
      model: model(),
      hash: { $in: batch.map((c) => c.hash) },
    })
      .select("hash vector")
      .limit(64)
      .lean();
    const cache = new Map(prior.map((c) => [c.hash, c.vector]));
    const missing = [
      ...new Map(
        batch.filter((c) => !cache.has(c.hash)).map((c) => [c.hash, c.text]),
      ).entries(),
    ];
    reused += batch.length - missing.length;
    if (missing.length) {
      const vectors = await embed(
        missing.map(([, s]) => s),
        signal,
      );
      missing.forEach(([key], n) => cache.set(key, vectors[n]));
    }
    signal.throwIfAborted();
    await mongoose.connection.transaction(async (session) => {
      const result = await Upload.updateOne(
        match,
        {
          $set: {
            "indexing.done": i + batch.length,
            "indexing.total": chunks.length,
            "indexing.stage": "embedding",
          },
        },
        { session },
      );
      if (!result.matchedCount) throw fail(409, "Stale task");
      await Chunk.bulkWrite(
        batch.map((c) => {
          const _id = hash(revision + "-" + c.position);
          return {
            replaceOne: {
              filter: { _id, ...scope },
              replacement: {
                _id,
                ...base,
                ...c,
                vector: cache.get(c.hash),
                status: "ready",
              },
              upsert: true,
            },
          };
        }),
        { session },
      );
    });
  }
  if (atlas()) {
    const [idx] = await Chunk.collection
      .listSearchIndexes("nexcript_vectors")
      .toArray();
    if (!idx?.queryable) throw Error("Index unavailable");
  }
  return {
    revision,
    indexing: {
      state: "ready",
      total: chunks.length,
      done: chunks.length,
      model: model(),
      version: version(),
      reused,
    },
  };
}
export async function publishIndex(match, result) {
  await mongoose.connection.transaction(async (session) => {
    const saved = await Upload.updateOne(
      match,
      { $set: result, $unset: { work: 1 } },
      { session },
    );
    if (saved.matchedCount)
      await Chunk.deleteMany(
        {
          user: match.user,
          file: match._id,
          revision: { $ne: result.revision },
        },
        { session },
      );
  });
}
