import { indexDocument, nextIndex, publishIndex } from "./rag/indexing.js";
import { model } from "./rag/embeddings.js";
import { publish } from "./services/jobs.js";
import { summarizeAll } from "./rag/summary.js";
import mongoose from "mongoose";
import { Worker, UnrecoverableError } from "bullmq";
import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { env } from "./config/env.js";
import { queueName, connection, closeQueue } from "./config/queue.js";
import { bounded, setting } from "./utils/concurrency.js";
import { openFileReadStream } from "./services/storageService.js";
import { pages } from "./services/pages.js";
import { reconcile } from "./services/jobs.js";
import Upload from "./models/Upload.js";

async function extract(doc, signal, progress) {
  const dir = await mkdtemp(tmpdir() + "/nx-");
  try {
    const path = dir + "/input";
    await pipeline(openFileReadStream(doc), createWriteStream(path), {
      signal,
    });
    return await pages(path, doc.fileType, signal, progress);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
export async function execute(job) {
  const { id, user, key } = job.data,
    kind = job.name;
  if (!["processing", "indexing", "summaryJob"].includes(kind))
    throw new UnrecoverableError("Unsupported task");
  const lease = randomUUID();
  const match = { _id: id, user, "work.key": key, "work.kind": kind };
  const doc = await Upload.findOneAndUpdate(
    match,
    {
      $inc: { "work.attempts": 1 },
      $set: {
        "work.lease": lease,
        [kind + ".state"]: "running",
        [kind + ".startedAt"]: new Date(),
      },
    },
    { returnDocument: "after", projection: "+pages +summaryParts" },
  );
  if (!doc) return;
  match["work.lease"] = lease;
  const controller = new AbortController();
  const watch = setInterval(
    () =>
      Upload.exists(match)
        .then((found) => {
          if (!found) controller.abort();
        })
        .catch(() => controller.abort()),
    3000,
  );
  const progress = async (values) => {
    const fields = Object.fromEntries(
      Object.entries(values).map(([k, v]) => [kind + "." + k, v]),
    );
    if (!(await Upload.updateOne(match, { $set: fields })).matchedCount)
      throw new UnrecoverableError("Cancelled");
  };
  try {
    if (doc.work.attempts > 3)
      throw new UnrecoverableError("Retries exhausted");
    const result = await bounded(
      (signal) =>
        kind === "summaryJob"
          ? summarizeAll(doc, signal, progress, match)
          : kind === "indexing"
            ? indexDocument(doc, signal, progress, match)
            : extract(doc, signal, progress),
      setting("JOB_MS", 240000, 900000),
      controller.signal,
    );
    result[kind].startedAt = doc[kind].startedAt;
    result[kind].finishedAt = new Date();
    result[kind].jobId = key;
    if (kind === "indexing") await publishIndex(match, result);
    else if (kind === "processing" && model() && result.extractedText) {
      const updated = await Upload.findOneAndUpdate(
        match,
        { $set: { ...result, ...nextIndex(doc.work.slot) } },
        { returnDocument: "after", projection: "user work" },
      );
      if (updated) publish(updated).catch(() => {});
    } else await Upload.updateOne(match, { $set: result, $unset: { work: 1 } });
  } catch (err) {
    const permanent =
      err.statusCode === 400 || err instanceof UnrecoverableError;
    const last = permanent || doc.work.attempts >= 3;
    await Upload.updateOne(match, {
      $set: {
        [kind + ".state"]: last ? "failed" : "queued",
        [kind + ".stage"]: last ? "failed" : "retrying",
        [kind + ".reason"]: permanent
          ? "Check the original file and retry."
          : "Processing interrupted. Please retry.",
        ...(last ? { [kind + ".finishedAt"]: new Date() } : {}),
      },
      ...(last ? { $unset: { work: 1 } } : {}),
    });
    if (permanent) throw new UnrecoverableError("Invalid document");
    throw Error("Processing interrupted");
  } finally {
    clearInterval(watch);
  }
}
export function start() {
  const worker = new Worker(queueName, execute, {
    connection: connection(true),
    concurrency: setting("WORKER_CONCURRENCY", 1, 4),
    maxStalledCount: 2,
  });
  worker.on("error", () => console.warn("Queue unavailable"));
  let syncing = false;
  const tick = async () => {
    if (syncing) return;
    syncing = true;
    try {
      await reconcile();
    } catch {
      console.warn("Queue reconciliation delayed");
    } finally {
      syncing = false;
    }
  };
  const timer = setInterval(tick, 15000);
  tick();
  worker.once("closing", () => clearInterval(timer));
  return worker;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    await mongoose.connect(env.MONGO_URI);
    await Upload.init();
    const worker = start();
    const stop = async () => {
      await worker.close();
      await closeQueue();
      await mongoose.disconnect();
    };
    process.once("SIGTERM", stop);
    process.once("SIGINT", stop);
  } catch {
    console.error(
      "Worker startup failed. Verify database and queue configuration.",
    );
    process.exit(1);
  }
}
