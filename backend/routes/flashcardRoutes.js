import { ownedId } from "../middleware/validate.js";
import express from "express";

import { protect } from "../middleware/authMiddleware.js";

import { generateFlashcards } from "../controllers/flashcardController.js";

const router = express.Router();

router.get(
  "/:id",

  protect,

  ownedId,
  generateFlashcards,
);

export default router;
