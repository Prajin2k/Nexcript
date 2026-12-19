import mongoose from "mongoose";
import { Router } from "express";
import { z } from "zod";
import { protect } from "../middleware/authMiddleware.js";
import { Conversation, Message } from "../models/Conversation.js";
import Upload from "../models/Upload.js";
import { listOwned, metadata } from "../services/documents.js";
const O = mongoose.Schema.Types.ObjectId;
const schema = new mongoose.Schema(
  { user: O, name: String, key: String, changes: Number },
  { autoIndex: false },
);
schema.index({ user: 1, key: 1 }, { unique: true });
export const Folder = mongoose.model("Folder", schema);
export const id = z.string().regex(/^[a-f0-9]{24}$/);
export const name = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[^\x00-\x1f]+$/);
export const page = z.coerce.number().int().min(1).max(10000).default(1);
export const route = (fn) => async (req, res, next) => {
  try {
    const result = await fn(req, req.user._id);
    if (!result) return res.sendStatus(404);
    res.json(result);
  } catch (e) {
    if (e instanceof z.ZodError) return res.sendStatus(400);
    if (e.code === 11000 || e.statusCode === 409) return res.sendStatus(409);
    if(e.statusCode===429)return res.sendStatus(429);
    if (e.statusCode === 404) return res.sendStatus(404);
    next(e);
  }
};
const r = Router();
r.use(protect);
r.get(
  "/folders",
  route(async (req, user) => {
    const folders = await Folder.find({ user })
      .sort({ key: 1 })
      .select("name")
      .limit(200)
      .lean();
    const counts = await Upload.aggregate([
      { $match: { user } },
      { $group: { _id: "$folder", n: { $sum: 1 } } },
    ]);
    return folders.map((f) => ({
      ...f,
      count: counts.find((c) => String(c._id) === String(f._id))?.n || 0,
    }));
  }),
);
r.post(
  "/folders",
  route(async ({ body }, user) => {
    const x = z.strictObject({ id: id.optional(), name }).parse(body);
    const data = { name: x.name, key: x.name.normalize("NFKC").toLowerCase() };
    if (x.id)
      return Folder.findOneAndUpdate({ _id: x.id, user }, data, {
        returnDocument: "after",
      });
    if ((await Folder.countDocuments({ user })) >= 200)
      throw Object.assign(Error(), { statusCode: 409 });
    return Folder.create({ ...data, user });
  }),
);
r.delete(
  "/folders/:id",
  route(({ params }, user) =>
    mongoose.connection.transaction(async (session) => {
      const folder = id.parse(params.id);
      if (
        !(await Folder.deleteOne({ _id: folder, user }, { session }))
          .deletedCount
      )
        return null;
      return Upload.updateMany(
        { user, folder },
        { $unset: { folder: 1 } },
        { session },
      );
    }),
  ),
);
r.patch(
  "/move/:id",
  route(({ params, body }, user) =>
    mongoose.connection.transaction(async (session) => {
      const { folder } = z.strictObject({ folder: id.nullable() }).parse(body);
      if (
        folder &&
        !(
          await Folder.updateOne(
            { _id: folder, user },
            { $inc: { changes: 1 } },
            { session },
          )
        ).matchedCount
      )
        return null;
      return Upload.findOneAndUpdate(
        { _id: id.parse(params.id), user },
        { folder },
        { returnDocument: "after", session },
      ).select("folder");
    }),
  ),
);
r.get(
  "/library",
  route(({ query }, user) => {
    const x = z
      .strictObject({
        page,
        q: z.string().max(100).default(""),
        folder: z.union([id, z.literal("none")]).optional(),
        type: z.enum(["pdf", "image"]).optional(),
        state: name.optional(),
        index: name.optional(),
        sort: z.enum(["title", "updatedAt", "createdAt"]).default("createdAt"),
      })
      .parse(query);
    const filter = {};
    if (x.q)
      filter.title = new RegExp(
        x.q.replace(/[^a-z0-9 ]/gi, (ch) => "\\" + ch),
        "i",
      );
    if (x.folder) filter.folder = x.folder === "none" ? null : x.folder;
    if (x.type) filter.fileType = x.type;
    if (x.state) filter["processing.state"] = x.state;
    if (x.index) filter["indexing.state"] = x.index;
    return listOwned(
      Upload,
      user,
      { page: x.page, limit: 12 },
      metadata + " folder",
      filter,
      { [x.sort]: x.sort === "title" ? 1 : -1, _id: -1 },
    );
  }),
);
r.get(
  "/threads/:id",
  route(async ({ params, query }, user) => {
    const file = id.parse(params.id);
    if (!(await Upload.exists({ _id: file, user }))) return null;
    return listOwned(
      Conversation,
      user,
      { page: page.parse(query.page), limit: 30 },
      "name count updatedAt",
      { file },
    );
  }),
);
r.post(
  "/threads/:id",
  route(async ({ params, body }, user) => {
    const file = id.parse(params.id);
    const x = z.strictObject({ id: id.optional(), name }).parse(body);
    return mongoose.connection.transaction(async (session) => {
      if (
        !(
          await Upload.updateOne(
            { _id: file, user },
            { $inc: { chatRevision: 1 } },
            { session },
          )
        ).matchedCount
      )
        return null;
      if (x.id)
        return Conversation.findOneAndUpdate(
          { _id: x.id, file, user },
          { name: x.name },
          { returnDocument: "after", session },
        );
      return new Conversation({ file, user, name: x.name }).save({ session });
    });
  }),
);
r.delete(
  "/threads/:file/:id",
  route(({ params }, user) =>
    mongoose.connection.transaction(async (session) => {
      const _id = id.parse(params.id),
        file = id.parse(params.file);
      if (
        !(await Conversation.deleteOne({ _id, file, user }, { session }))
          .deletedCount
      )
        return null;
      return Message.deleteMany({ conversation: _id, user }, { session });
    }),
  ),
);
export default r;
