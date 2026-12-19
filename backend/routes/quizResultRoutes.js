import { validate } from "../middleware/validate.js";
import express from "express";

import { protect } from "../middleware/authMiddleware.js";

import { saveQuizResult } from "../controllers/quizResultController.js";

const router = express.Router();

router.post(
  "/save",

  protect,

  validate("submission"),
  saveQuizResult,
);

export default router;
