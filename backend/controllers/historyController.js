import Upload from "../models/Upload.js";
import Chat from "../models/Chat.js";
import QuizResult from "../models/QuizResult.js";
import { findOwnedUpload } from "../utils/authz.js";
import { deleteFileFromStorage } from "../services/storageService.js";

// GET ALL FILES (scoped to authenticated user)
export const getUploads = async (req, res) => {
  try {
    const pageRaw = Number.parseInt(req.query.page, 10);
    const limitRaw = Number.parseInt(req.query.limit, 10);

    const query = Upload.find({ user: req.user._id })
      .select("-extractedText") // Avoid transferring huge extractedText blobs on list view
      .sort({ createdAt: -1 });

    // Backward-compatible optional pagination: only paginate when caller requests it
    if (Number.isInteger(pageRaw) && pageRaw > 0) {
      const limit =
        Number.isInteger(limitRaw) && limitRaw > 0 && limitRaw <= 100
          ? limitRaw
          : 20;
      query.skip((pageRaw - 1) * limit).limit(limit);
    }

    const uploads =
      typeof query.lean === "function" ? await query.lean() : await query;

    return res.status(200).json(uploads);
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch uploaded files.",
    });
  }
};

// DELETE FILE (ownership enforced, cleans up physical file + related Chat & QuizResult docs)
export const deleteUpload = async (req, res) => {
  try {
    const { id } = req.params;

    const upload = await findOwnedUpload(id, req.user._id, res);
    if (!upload) return;

    // Delete physical file from GridFS or legacy local storage
    await deleteFileFromStorage(upload);

    // Remove associated Chat and QuizResult records
    await Promise.all([
      Chat.deleteMany({ fileId: upload._id }),
      QuizResult.deleteMany({ file: upload._id, user: req.user._id }),
      Upload.deleteOne({ _id: upload._id, user: req.user._id }),
    ]);

    return res.status(200).json({
      message: "File deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to delete file.",
    });
  }
};
