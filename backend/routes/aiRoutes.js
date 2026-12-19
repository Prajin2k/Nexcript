import { validate, ownedId } from "../middleware/validate.js";
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { generateSummary } from "../controllers/aiController.js";

const router = express.Router();

// AI SUMMARY
router.post(
  "/summary/:id",
  protect,
  ownedId,
  validate("empty"),
  generateSummary,
);

export default router;
