import mongoose from "mongoose";

const uploadSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },

    fileUrl: {
      type: String,
      required: true,
    },

    storageBackend: {
      type: String,
      enum: ["local", "gridfs"],
      default: "local",
    },

    storageId: {
      type: String,
      default: null,
    },

    mimeType: {
      type: String,
      default: null,
    },

    sizeBytes: {
      type: Number,
      default: null,
    },

    extractedText: {
      type: String,
      default: "",
    },

    aiNotes: {
      type: String,
      default: "",
    },

    fileType: {
      type: String,
      enum: ["pdf", "image"],
      required: true,
    },

    summary: {
      type: String,
      default: "",
    },

    flashcards: [
      {
        question: { type: String, required: true },
        answer: { type: String, required: true },
      },
    ],

    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for fast per-user listing sorted by newest first
uploadSchema.index({ user: 1, createdAt: -1 });

const Upload = mongoose.model("Upload", uploadSchema);

export default Upload;
