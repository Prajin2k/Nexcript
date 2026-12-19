import { control } from "../services/jobs.js";
import { summaryResponse } from "../services/coverage.js";
import { model } from "../rag/embeddings.js";
import { enabled } from "../config/queue.js";
import { queueIndex } from "../rag/indexing.js";
import { Router } from "express";
import { protect } from "../middleware/authMiddleware.js";
import { paged, ownedId, validate } from "../middleware/validate.js";
import { getUploads, deleteUpload } from "../controllers/historyController.js";
import { serveUploadedFile } from "../controllers/uploadController.js";
import { metadata } from "../services/documents.js";
import { findOwnedUpload } from "../utils/authz.js";
import Upload from "../models/Upload.js";

const router = Router();
router.use(protect);
router.get("/", paged, getUploads);
const show = (fields) => async (req, res) => {
  const doc = await findOwnedUpload(req.params.id, req.user._id, res, fields);
  if (doc) res.json({ ...doc.toObject(), canIndex: !!model() && enabled() });
};
router.get("/:id", ownedId, show(metadata));
router.get(
  "/:id/content",
  ownedId,
  show("extractedText aiNotes summary summaryStatus processing"),
);
router.get("/:id/status", ownedId, async (req, res) => {
  const doc = await findOwnedUpload(
    req.params.id,
    req.user._id,
    res,
    "processing indexing summaryStatus summaryJob",
  );
  if (doc)
    res.json({
      processing: doc.processing?.state ? doc.processing : { state: "unknown" },
      indexing: doc.indexing,
      summaryJob: doc.summaryJob,
      summaryStatus: doc.summaryStatus ?? "unknown",
    });
});
router.get(
  "/:id/preview",
  ownedId,
  validate("preview", "query"),
  serveUploadedFile,
);
router.patch("/:id", ownedId, validate("rename"), async (req, res) => {
  const doc = await Upload.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { title: req.body.title } },
    { returnDocument: "after", runValidators: true },
  ).select(metadata);
  if (!doc) return res.status(404).json({ message: "Document not found." });
  res.json(doc);
});
router.post("/:id/:action", ownedId, (req, res, next) =>
  ["retry", "cancel"].includes(req.params.action) ? control(req, res) : next(),
);
router.get("/:id/thumbnail", ownedId, async (req, res) => {
  const doc = await findOwnedUpload(
    req.params.id,
    req.user._id,
    res,
    "+thumbnail _id",
  );
  if (!doc) return;
  if (!doc.thumbnail) return res.sendStatus(404);
  res.type("image/jpeg").send(doc.thumbnail);
});
router.post("/:id/reindex", ownedId, async (req, res) => {
  const filter = { _id: req.params.id, user: req.user._id };
  if (!(await Upload.exists(filter)))
    return res.status(404).json({ message: "Document not found." });
  const doc = await queueIndex(filter);
  res.status(202).json(doc.indexing);
});
router.get("/:id/summary", ownedId, async (req, res) => {
  const doc = await findOwnedUpload(
    req.params.id,
    req.user._id,
    res,
    "summary summaryStatus summaryJob processing",
  );
  if (doc) res.json({ ...summaryResponse(doc), summaryJob: doc.summaryJob });
});
router.delete("/:id", ownedId, deleteUpload);
export default router;
