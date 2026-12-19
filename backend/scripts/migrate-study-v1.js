import "dotenv/config";
import mongoose from "mongoose";
import { pathToFileURL } from "node:url";
import { Folder } from "../routes/workspace.js";
import { Conversation } from "../models/Conversation.js";
import { studyModels, Preferences } from "../models/Study.js";
import Run, { ResearchUsage } from "../models/Research.js";
import Quiz from "../models/QuizResult.js";
import Upload from "../models/Upload.js";
export async function migrateStudy(apply = false) {
  const models = [
    Run,
    ResearchUsage,
    Folder,
    Conversation,
    Upload,
    Quiz,
    Preferences,
    ...studyModels,
  ];
  if (apply) for (const model of models) await model.createIndexes();
  return {
    apply,
    collections: models.map((m) => m.collection.name),
    graded: await Quiz.countDocuments({ state: "graded" }),
    legacy: await Conversation.countDocuments({ file: { $exists: false } }),
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      autoIndex: false,
      autoCreate: false,
    });
    console.log(await migrateStudy(process.argv[2] === "--apply"));
  } catch {
    console.error(
      "Study migration failed. Inspect existing indexes and duplicates.",
    );
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
