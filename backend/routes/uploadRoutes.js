import { validate, ownedId } from "../middleware/validate.js";
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import upload from "../middleware/uploadMiddleware.js";
import {
  saveNotes,
  uploadPDF,
  serveUploadedFile,
} from "../controllers/uploadController.js";

const router = express.Router();

// PDF / IMAGE UPLOAD
router.post("/pdf", protect, upload.single("pdf"), uploadPDF);

// AUTHENTICATED DOCUMENT PREVIEW / DOWNLOAD (?download=1 for attachment)
router.get(
  "/file/:id",
  protect,
  ownedId,
  validate("preview", "query"),
  serveUploadedFile,
);

// SAVE NOTES
router.post("/save-notes", protect, validate("notes"), saveNotes);

export default router;
