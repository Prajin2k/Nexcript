import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import Run, { ResearchUsage } from "../models/Research.js";
import Upload from "../models/Upload.js";
import { request, execute } from "../research/tools.js";
import { verify } from "../rag/verify.js";
import { Revocation } from "../services/session.js";
import { hash } from "../rag/chunks.js";
import { protect } from "../middleware/authMiddleware.js";
import { page, route } from "./workspace.js";
import { createSemaphore } from "../utils/concurrency.js";
import { listOwned } from "../services/documents.js";
const r = Router(),
  live = new Map(),
  slots = createSemaphore(3, 4, 1500, 28000);
const conflict = () => {
  throw Object.assign(Error(), { statusCode: 409 });
};
const scope = (req, user) => ({ user, key: z.uuid().parse(req.params.key) });
async function authorized(user, files, session) {
  return (
    (await Upload.countDocuments({ _id: { $in: files }, user }).session(
      session || null,
    )) === files.length
  );
}
async function sweep(user) {
  await Run.updateMany(
    {
      user,
      status: "running",
      createdAt: { $lt: new Date(Date.now() - 35000) },
    },
    {
      $set: { status: "failed", category: "interrupted" },
      $unset: { active: 1 },
    },
  );
}
async function visible(user, run) {
  if (!run || !(await authorized(user, run.files))) return null;
  const refs = [
    ...(run.result?.extra || []),
    ...(run.result?.findings || []).flatMap((f) => f.citations),
  ];
  if (refs.length && !(await verify(user, run.files, refs)))
    return { ...run, result: null, status: "stale" };
  return run;
}
r.use(protect);
r.get(
  "/",
  route(async ({ query }, user) => {
    await sweep(user);
    return listOwned(
      Run,
      user,
      { page: page.parse(query.page), limit: 10 },
      "key question mode status createdAt durationMs savedAt",
    );
  }),
);
r.get(
  "/:key",
  route(async (req, user) => {
    await sweep(user);
    return visible(user, await Run.findOne(scope(req, user)).lean());
  }),
);
r.post(
  "/:key/cancel",
  route(async (req, user) => {
    const match = scope(req, user);
    const cancelled = await Run.findOneAndUpdate(
      { ...match, status: "running" },
      { $set: { status: "cancelled" }, $unset: { active: 1 } },
      { returnDocument: "after" },
    );
    live.get(user + match.key)?.abort();
    return cancelled || visible(user, await Run.findOne(match).lean());
  }),
);
const confirm = (body) =>
  z.strictObject({ confirm: z.literal(true) }).parse(body);
r.delete(
  "/:key",
  route(async (req, user) => {
    confirm(req.body);
    const match = scope(req, user);
    live.get(user + match.key)?.abort();
    return Run.findOneAndDelete(match).select("key");
  }),
);
r.post(
  "/:key/save",
  route(async (req, user) => {
    confirm(req.body);
    const match = { ...scope(req, user), mode: "plan", status: "completed" };
    const run = await Run.findOne(match);
    if (!run || !(await authorized(user, run.files))) return null;
    if (run.savedAt) return run;
    if ((await Run.countDocuments({ user, savedAt: { $exists: true } })) >= 50)
      conflict();
    return Run.findOneAndUpdate(
      match,
      { $set: { savedAt: new Date() }, $unset: { expiresAt: 1 } },
      { returnDocument: "after" },
    );
  }),
);
r.post(
  "/",
  route(async (req, user) => {
    const input = request.parse(req.body),
      { files, key } = input;
    const match = { user, key },
      signature = hash(JSON.stringify(input));
    await sweep(user);
    if (!(await authorized(user, files))) return null;
    const previous = await Run.findOne(match).lean();
    if (previous)
      return previous.signature === signature
        ? visible(user, previous)
        : conflict();
    // Count starts independently of deletable history, across replicas.
    const hour = Math.floor(Date.now() / 3600000);
    const bucket = hash(String(user) + "/" + hour);
    const quota = await ResearchUsage.findOneAndUpdate(
      { _id: bucket },
      {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt: new Date((hour + 2) * 3600000) },
      },
      { upsert: true, returnDocument: "after" },
    );
    if (quota.count > 20)
      throw Object.assign(Error("Research limit reached"), { statusCode: 429 });
    const run = await Run.create({
      ...input,
      user,
      signature,
      active: user,
      status: "running",
      expiresAt: new Date(Date.now() + 30 * 86400000),
    });
    const lock = { ...match, _id: run._id, status: "running" };
    const controller = new AbortController();
    live.set(user + key, controller);
    const start = Date.now(),
      duration = () => Date.now() - start;
    async function step(name) {
      if (
        !(await Run.exists(lock)) ||
        Date.now() >= req.sessionExpiry.getTime() ||
        (await Revocation.exists({ _id: req.sessionKey }))
      )
        controller.abort();
      controller.signal.throwIfAborted();
      if (
        !(
          await Run.updateOne(lock, {
            $push: { steps: { name, at: new Date() } },
          })
        ).matchedCount
      )
        conflict();
    }
    try {
      const result = await slots.run(
        (signal) => execute({ user, input, signal, step, warnings: new Set() }),
        AbortSignal.any([controller.signal, req.operationSignal]),
      );
      const status =
        result.schedule || (result.findings?.length && !result.missing.length)
          ? "completed"
          : "partial";
      await mongoose.connection.transaction(async (session) => {
        if (
          Date.now() >= req.sessionExpiry.getTime() ||
          (await Revocation.exists({ _id: req.sessionKey }).session(session))
        )
          throw Error();
        const owned = await Upload.updateMany(
          { _id: { $in: files }, user },
          { $inc: { chatRevision: 1 } },
          { session, timestamps: false },
        );
        if (owned.matchedCount !== files.length) throw Error();
        req.operationSignal.throwIfAborted();
        await Run.updateOne(
          lock,
          {
            $set: { status, result, durationMs: duration() },
            $unset: { active: 1 },
          },
          { session },
        );
      });
    } catch {
      const cancelled =
        controller.signal.aborted || req.operationSignal.aborted;
      await Run.updateOne(lock, {
        $set: {
          status: cancelled ? "cancelled" : "failed",
          category: cancelled ? "cancelled" : "execution",
          durationMs: duration(),
        },
        $unset: { active: 1 },
      });
    } finally {
      live.delete(user + key);
    }
    return visible(user, await Run.findOne(match).lean());
  }),
);
export default r;
