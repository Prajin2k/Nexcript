import { ownedId, paged } from "../middleware/validate.js";
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { getUploads, deleteUpload } from "../controllers/historyController.js";

const router = express.Router();

// GET FILES

router.get("/", protect, paged, getUploads);

// DELETE FILE

router.delete("/:id", protect, ownedId, deleteUpload);

export default router;
