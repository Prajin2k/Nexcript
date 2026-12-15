import path from "path";

export const UPLOADS_ROOT = path.resolve(process.cwd(), "uploads");

/**
 * Normalizes a stored local upload path to forward-slash relative format: uploads/<filename>
 */
export const normalizeUploadPath = (filePath) => {
  if (!filePath || typeof filePath !== "string") return "";
  const normalized = filePath.replace(/\\/g, "/");
  const baseName = path.basename(normalized);
  return `uploads/${baseName}`;
};

/**
 * Safely resolves a stored fileUrl to an absolute path strictly inside UPLOADS_ROOT.
 * Prevents path traversal (e.g. ../../.env) and handles Windows backslash paths on Linux.
 * Returns null if the resolved path escapes UPLOADS_ROOT.
 */
export const resolveSafeUploadPath = (storedPath) => {
  if (!storedPath || typeof storedPath !== "string") return null;

  const posixPath = storedPath.replace(/\\/g, "/");
  // Reject explicit null bytes
  if (posixPath.includes("\0")) return null;

  // Reject any path containing traversal segments
  const segments = posixPath.split("/");
  if (segments.includes("..")) return null;

  // Allow either "uploads/<file>" or bare "<file>" or absolute path inside UPLOADS_ROOT
  const candidate = path.isAbsolute(storedPath)
    ? path.resolve(storedPath)
    : path.resolve(UPLOADS_ROOT, path.basename(posixPath));

  const relative = path.relative(UPLOADS_ROOT, candidate);
  if (
    !relative ||
    relative.startsWith("..") ||
    path.isAbsolute(relative)
  ) {
    return null;
  }

  return candidate;
};
