import { env } from "../config/env.js";

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  // Handle Multer errors cleanly
  if (err && err.name === "MulterError") {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "File size exceeds the 10MB limit."
        : "File upload error.";
    return res.status(400).json({
      success: false,
      message,
    });
  }

  // Handle invalid JSON body syntax errors
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "Malformed JSON request body.",
    });
  }

  const statusCode = err.statusCode || err.status || 500;

  if (env.NODE_ENV !== "test") {
    console.error(`[${req.method} ${req.originalUrl}] Error:`, err.message);
  }

  const safeMessage =
    statusCode >= 500 && env.NODE_ENV === "production"
      ? "Internal Server Error"
      : err.message || "Server Error";

  return res.status(statusCode).json({
    success: false,
    message: safeMessage,
  });
};

export default errorHandler;
