import QuizResult from "../models/QuizResult.js";
import { findOwnedUpload } from "../utils/authz.js";

export const saveQuizResult = async (req, res) => {
  try {
    const { fileId, score, total } = req.body || {};

    if (
      typeof score !== "number" ||
      typeof total !== "number" ||
      !Number.isFinite(score) ||
      !Number.isFinite(total) ||
      !Number.isInteger(score) ||
      !Number.isInteger(total)
    ) {
      return res.status(400).json({
        message: "Score and total must be valid integers.",
      });
    }

    if (total <= 0 || score < 0 || score > total) {
      return res.status(400).json({
        message: "Invalid score or total value.",
      });
    }

    const upload = await findOwnedUpload(fileId, req.user._id, res);
    if (!upload) return;

    const percentage = Math.round((score / total) * 100);

    const result = await QuizResult.create({
      user: req.user._id,
      file: upload._id,
      score,
      total,
      percentage,
    });

    return res.status(201).json(result);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to save quiz result.",
    });
  }
};
