import multer from "multer";
import fs from "fs";
import path from "path";
import { UPLOADS_ROOT } from "../utils/safePath.js";
import { isAllowedExtension } from "../utils/fileValidation.js";

if (!fs.existsSync(UPLOADS_ROOT)) {
  fs.mkdirSync(UPLOADS_ROOT, { recursive: true });
}

// STORAGE CONFIG
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOADS_ROOT);
  },

  filename: function (req, file, cb) {
    const uniqueName =
      Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname || "").toLowerCase();
    const safeExt = [".pdf", ".png", ".jpg", ".jpeg"].includes(ext)
      ? ext
      : "";

    cb(null, uniqueName + safeExt);
  },
});

// FILE FILTER (first line of defense; magic-byte check runs in controller)
const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/jpg",
  ];

  if (
    allowedTypes.includes(file.mimetype) &&
    isAllowedExtension(file.originalname)
  ) {
    cb(null, true);
  } else {
    const err = new Error("Only PDF, PNG, JPG, JPEG files are allowed.");
    err.statusCode = 400;
    cb(err, false);
  }
};

// MULTER CONFIG (10MB hard limit)
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
});

export default upload;
