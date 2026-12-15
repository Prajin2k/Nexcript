import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { chatWithPDF, getChatHistory } from "../controllers/chatController.js";

const router = express.Router();

// GET CHAT HISTORY
router.get("/:id", protect, getChatHistory);

// CHAT WITH PDF
router.post("/:id", protect, chatWithPDF);

export default router;
