import mongoose from "mongoose";
const O = mongoose.Schema.Types.ObjectId;
function model(name, fields, indexes) {
  const schema = new mongoose.Schema(
    { user: { type: O, required: true }, ...fields },
    { timestamps: true, autoIndex: false },
  );
  for (const [keys, unique = false] of indexes) schema.index(keys, { unique });
  return mongoose.model(name, schema);
}
export const Preferences = model(
  "Preferences",
  { language: String, zone: String, goal: Number },
  [[{ user: 1 }, true]],
);
const base = {
  file: O,
  card: O,
  version: Number,
  reviews: Number,
  due: String,
  interval: Number,
  lapses: Number,
  outcome: String,
  reviewedAt: Date,
};
export const Schedule = model("Schedule", base, [
  [{ user: 1, file: 1, card: 1 }, true],
  [{ user: 1, due: 1 }],
]);
export const Review = model("Review", { ...base, key: String }, [
  [{ user: 1, key: 1 }, true],
  [{ user: 1, reviewedAt: -1 }],
  [{ user: 1, file: 1, card: 1, version: 1 }, true],
]);
export const Note = model(
  "StudyNote",
  {
    file: O,
    key: String,
    title: String,
    language: String,
    sections: [{ text: String, page: Number, excerpt: String }],
    partial: Boolean,
    skipped: [Number],
  },
  [[{ user: 1, file: 1, key: 1 }, true], [{ user: 1, createdAt: -1 }]],
);
export const Decision = model(
  "StudyDecision",
  { file: O, key: String, state: String, alias: String },
  [[{ user: 1, file: 1, key: 1 }, true], [{ user: 1, updatedAt: -1 }]],
);
export const studyModels = [Decision, Schedule, Review, Note];
