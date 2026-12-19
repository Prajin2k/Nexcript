import mongoose from "mongoose";
const schema = new mongoose.Schema(
  {
    _id: String,
    user: mongoose.Schema.Types.ObjectId,
    file: mongoose.Schema.Types.ObjectId,
    revision: String,
    model: String,
    version: String,
    page: Number,
    position: Number,
    method: String,
    text: String,
    hash: String,
    vector: [Number],
    terms: [String],
    status: String,
  },
  { versionKey: false, autoIndex: false },
);
schema.index({ user: 1, file: 1, revision: 1, position: 1 });
schema.index({ user: 1, file: 1, model: 1, hash: 1 });
schema.index({ user: 1, file: 1, revision: 1, terms: 1 });
export default mongoose.model("Chunk", schema);
