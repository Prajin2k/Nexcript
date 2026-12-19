import mongoose from "mongoose";
import Upload from "../models/Upload.js";

export const isValidObjectId = (id) => {
  return typeof id === "string" && mongoose.isValidObjectId(id);
};

/**
 * Validates ObjectId and verifies document ownership for the authenticated user.
 * Sends HTTP 400 for malformed IDs or HTTP 404 for nonexistent/unauthorized documents.
 * Returns the Upload document when authorized, or null if a response was already sent.
 */
export const findOwnedUpload = async (id, userId, res, fields) => {
  if (!isValidObjectId(id)) {
    res.status(400).json({ message: "Invalid document ID." });
    return null;
  }

  const upload = await Upload.findOne({ _id: id, user: userId }, fields);

  if (!upload) {
    res.status(404).json({ message: "Document not found." });
    return null;
  }

  if (
    fields?.includes("extractedText") &&
    !fields.includes("aiNotes") &&
    ["queued", "running", "cancelled", "failed"].includes(
      upload.processing?.state,
    )
  ) {
    res
      .status(409)
      .json({ message: "Document is not ready. Check processing status." });
    return null;
  }
  return upload;
};
