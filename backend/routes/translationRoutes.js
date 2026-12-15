import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { translateText } from "../controllers/translationController.js";

const router = express.Router();

router.post("/translate", protect, translateText);

export default router;
