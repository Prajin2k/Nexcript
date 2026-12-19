import { findOwnedUpload } from "../utils/authz.js";
import { deleteFileFromStorage } from "../services/storageService.js";
import { documents } from "../services/documents.js";
import { deleteRecords } from "../services/conversations.js";
import { reportPage } from "../services/pagination.js";

export async function getUploads(req, res) {
  const { items, total } = await documents(req.user._id, res.locals.pagination);
  reportPage(res, total);
  res.json(items);
}
export async function deleteUpload(req, res) {
  const upload = await findOwnedUpload(
    req.params.id,
    req.user._id,
    res,
    "user fileUrl storageId storageBackend",
  );
  if (!upload) return;
  await deleteRecords(upload);
  await deleteFileFromStorage(upload);
  res.json({ message: "File deleted successfully" });
}
