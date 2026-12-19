import mongoose from "mongoose";
import { createHash } from "node:crypto";
const schema = new mongoose.Schema(
  { _id: String, expiresAt: { type: Date, expires: 0, required: true } },
  { autoIndex: false },
);
export const Revocation = mongoose.model("Revocation", schema);
export const fingerprint = (token) =>
  createHash("sha256").update(token).digest("hex");
export async function logout(req, res) {
  await Revocation.updateOne(
    { _id: req.sessionKey },
    { $set: { expiresAt: req.sessionExpiry } },
    { upsert: true },
  );
  res.sendStatus(204);
}
