import mongoose from "mongoose";
const { Schema } = mongoose,
  O = Schema.Types.ObjectId;
const schema = new Schema(
  {
    user: { type: O, required: true },
    key: String,
    signature: String,
    files: [O],
    question: String,
    mode: String,
    criteria: String,
    language: String,
    status: String,
    steps: [{ _id: false, name: String, at: Date }],
    result: Schema.Types.Mixed,
    category: String,
    durationMs: Number,
    expiresAt: Date,
    savedAt: Date,
    active: O,
  },
  { timestamps: true, autoIndex: false },
);
schema.index({ user: 1, key: 1 }, { unique: true });
schema.index({ active: 1 }, { unique: true, sparse: true });
schema.index({ user: 1, createdAt: -1, _id: -1 });
schema.index({ user: 1, files: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
const usageSchema = new Schema(
  { _id: String, count: Number, expiresAt: Date },
  { autoIndex: false },
);
usageSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const ResearchUsage = mongoose.model("ResearchUsage", usageSchema);
export default mongoose.model("Research", schema);
