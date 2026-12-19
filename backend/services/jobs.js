import { randomUUID, createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import Upload from "../models/Upload.js";
import { connection, capacity, enabled, producer } from "../config/queue.js";
export async function digest(path) {
  const hash = createHash("sha256");
  for await (const part of createReadStream(path)) hash.update(part);
  return hash.digest("hex");
}
export const active = ["queued", "running"];
export function fail(statusCode, message) {
  return Object.assign(Error(message), { statusCode });
}
export async function schedule(kind, save) {
  if (!enabled() || !process.env.REDIS_URL)
    throw fail(503, "Processing unavailable.");
  try {
    connection();
  } catch {
    throw fail(503, "Invalid queue configuration.");
  }
  const key = randomUUID();
  const taken = new Set(
    await Upload.distinct("work.slot", { "work.slot": { $exists: true } }),
  );
  for (let slot = 0; slot < capacity(); slot++) {
    if (taken.has(slot)) continue;
    try {
      const work = { slot, key, kind, attempts: 0 };
      const doc = await save({
        work,
        [kind]: { jobId: key, state: "queued", stage: "queued" },
      });
      if (!doc) throw fail(409, "Document state changed.");
      // MongoDB is the durable outbox. Redis publication may safely lag acceptance.
      publish(doc).catch(() => {});
      return doc;
    } catch (e) {
      if (e.code !== 11000 || !e.keyPattern?.["work.slot"]) throw e;
    }
  }
  throw fail(503, "Queue full. Please retry later.");
}
export async function publish(doc) {
  const { key } = doc.work;
  const queue = producer();
  const old = await queue.getJob(key);
  if (old) {
    if (!["failed", "completed"].includes(await old.getState())) return;
    await old.remove();
  }
  if (!(await Upload.exists({ _id: doc._id, "work.key": key }))) return;
  if ((await queue.getWaitingCount()) >= capacity()) return;
  await queue.add(
    doc.work.kind,
    { id: String(doc._id), user: String(doc.user), key },
    { jobId: key },
  );
}
export async function reconcile() {
  const controls = await Upload.find({ "work.slot": { $exists: true } })
    .select("work user")
    .limit(capacity())
    .lean();
  for (const doc of controls) await publish(doc);
}
export async function control(req, res) {
  const filter = { _id: req.params.id, user: req.user._id };
  const doc = await Upload.findOne(filter).select("processing work user");
  if (!doc) return res.status(404).json({ message: "Document not found." });
  if (req.params.action === "cancel") {
    if (!doc.work?.key)
      return res.status(409).json({ message: "No active job." });
    const field = doc.work.kind;
    const result = await Upload.updateOne(
      { ...filter, "work.key": doc.work.key },
      {
        $unset: { work: 1 },
        $set: {
          [field + ".state"]: "cancelled",
          [field + ".finishedAt"]: new Date(),
        },
      },
    );
    if (!result.modifiedCount) return res.sendStatus(409);
    if (enabled())
      producer()
        .getJob(doc.work.key)
        .then((job) => job?.remove())
        .catch(() => {});
    return res.json({ state: "cancelled" });
  }
  const queued = await schedule("processing", (data) =>
    Upload.findOneAndUpdate(
      {
        ...filter,
        "work.key": { $exists: false },
        "processing.state": { $in: ["failed", "cancelled", "empty"] },
      },
      { $set: data },
      { returnDocument: "after" },
    ),
  );
  res.status(202).json(queued.processing);
}
