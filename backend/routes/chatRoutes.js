import { validate, ownedId, paged } from "../middleware/validate.js";
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { chatWithPDF, getChatHistory } from "../controllers/chatController.js";

const router = express.Router();

// GET CHAT HISTORY
router.get("/:id", protect, ownedId, paged, getChatHistory);
router.get("/:id/:thread",protect,ownedId,paged,getChatHistory);

// CHAT WITH PDF
router.post("/:id", protect, ownedId, validate("chat"), chatWithPDF);

export default router;
