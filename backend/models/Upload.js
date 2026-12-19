import mongoose from "mongoose";

const uploadSchema = new mongoose.Schema(
  {
    folder: mongoose.Schema.Types.ObjectId,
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

    summaryParts: {
      type: [{ _id: false, hash: String, text: String }],
      default: undefined,
      select: false,
    },
    summaryJob: {
      state: String,
      stage: String,
      jobId: String,
      reason: String,
      done: Number,
      total: Number,
      startedAt: Date,
      finishedAt: Date,
      missing: { type: [Number], default: undefined },
      pages: { type: [Number], default: undefined },
    },
    revision: String,
    indexing: {
      state: String,
      jobId: String,
      stage: String,
      model: String,
      version: String,
      total: Number,
      done: Number,
      reused: Number,
      reason: String,
      startedAt: Date,
      finishedAt: Date,
    },
    digest: { type: String, select: false },
    thumbnail: { type: Buffer, select: false },
    pages: {
      type: [
        {
          _id: false,
          number: Number,
          start: Number,
          characters: Number,
          status: String,
          method: String,
          ocr: Boolean,
          confidence: Number,
          warning: String,
        },
      ],
      default: undefined,
      select: false,
    },
    work: {
      slot: Number,
      key: String,
      kind: String,
      lease: String,
      attempts: Number,
    },
    chatRevision: Number,
    processing: {
      hasThumbnail: Boolean,
      stage: String,
      visited: Number,
      ocrPages: Number,
      emptyPages: Number,
      reason: String,
      jobId: String,
      state: {
        type: String,
        enum: [
          "complete",
          "partial",
          "empty",
          "unknown",
          "queued",
          "running",
          "failed",
          "cancelled",
        ],
      },
      startedAt: Date,
      finishedAt: Date,
      ocr: Boolean,
      totalPages: Number,
      processedPages: Number,
      skippedPages: Number,
      failedPages: Number,
      characters: Number,
      coverage: Number,
      truncated: Boolean,
      warnings: { type: [String], default: undefined },
    },
    summaryStatus: { type: String, enum: ["complete", "partial", "unknown"] },
    summary: {
      type: String,
      default: "",
    },

    flashcards: [
      {
        source: { page: Number, method: String, excerpt: String },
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
  },
);

// Compound index for fast per-user listing sorted by newest first
uploadSchema.index({user:1,folder:1,createdAt:-1});
uploadSchema.index({ user: 1, createdAt: -1 });

uploadSchema.index(
  { user: 1, digest: 1 },
  { unique: true, partialFilterExpression: { digest: { $type: "string" } } },
);
uploadSchema.index({ "work.slot": 1 }, { unique: true, sparse: true });
const Upload = mongoose.model("Upload", uploadSchema);

export default Upload;
