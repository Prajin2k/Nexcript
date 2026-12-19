import mongoose from "mongoose";

const quizResultSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    file: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Upload",
      required: true,
      index: true,
    },

    state: { type: String, enum: ["pending", "graded", "unverified"] },
    submittedAt: Date,
    incorrect: Number,
    questions: {
      type: [
        {
          source: { page: Number, method: String, excerpt: String },
          question: String,
          options: [String],
          answer: String,
        },
      ],
      select: false,
      default: undefined,
    },
    answers: {
      type: [{ id: Number, option: String }],
      select: false,
      default: undefined,
    },
    score: {
      type: Number,
      required() {
        return this.state !== "pending";
      },
      min: 0,
    },

    total: {
      type: Number,
      required: true,
      min: 1,
    },

    percentage: {
      type: Number,
      required() {
        return this.state !== "pending";
      },
      min: 0,
      max: 100,
    },
  },
  {
    timestamps: true,
    autoIndex: false,
  },
);

quizResultSchema.index({ user: 1, file: 1, createdAt: -1 });

quizResultSchema.index({ user: 1, createdAt: -1, _id: -1 });
const QuizResult = mongoose.model("QuizResult", quizResultSchema);

export default QuizResult;
