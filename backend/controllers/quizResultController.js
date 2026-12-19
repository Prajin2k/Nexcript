import { submitAttempt } from "../services/assessment.js";
import { isValidObjectId } from "../utils/authz.js";
import QuizResult from "../models/QuizResult.js";
import { findOwnedUpload } from "../utils/authz.js";

export const saveQuizResult = async (req, res) => {
  try {
    const { fileId, score, total, attemptId, answers } = req.body || {};
    if (attemptId !== undefined || answers !== undefined) {
      if (
        !isValidObjectId(attemptId) ||
        score !== undefined ||
        total !== undefined
      )
        return res.status(400).json({ message: "Invalid attempt." });
      const upload = await findOwnedUpload(fileId, req.user._id, res, "_id");
      if (!upload) return;
      const result = await submitAttempt(
        req.user._id,
        upload._id,
        attemptId,
        answers,
      );
      if (result === null)
        return res.status(404).json({ message: "Attempt not found." });
      if (!result)
        return res
          .status(400)
          .json({ message: "Invalid or conflicting answers." });
      return res.status(201).json(result);
    }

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

    if (total > 100 || total <= 0 || score < 0 || score > total) {
      return res.status(400).json({
        message: "Invalid score or total value.",
      });
    }

    const upload = await findOwnedUpload(fileId, req.user._id, res, "_id");
    if (!upload) return;

    const percentage = Math.round((score / total) * 100);

    const result = await QuizResult.create({
      user: req.user._id,
      file: upload._id,
      score,
      total,
      state: "unverified",
      percentage,
    });

    return res.status(201).json(result);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to save quiz result.",
    });
  }
};
