import { validate, ownedId } from "../middleware/validate.js";
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { generateQuiz } from "../controllers/quizController.js";

const router = express.Router();

// GENERATE QUIZ
router.get("/:id", protect, ownedId, validate("quiz", "query"), generateQuiz);

export default router;
