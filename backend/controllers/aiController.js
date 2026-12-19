import { findOwnedUpload } from "../utils/authz.js";
import { summaryResponse } from "../services/coverage.js";
import { summarize } from "../services/summaries.js";

export const generateSummary = async (req, res) => {
  try {
    const { id } = req.params;

    const upload = await findOwnedUpload(
      id,
      req.user._id,
      res,
      "summary summaryStatus extractedText processing",
    );
    if (!upload) return;

    // Preserve summary caching
    if (
      upload.summaryStatus !== "partial" &&
      upload.summary &&
      upload.summary.trim()
    ) {
      return res.status(200).json(summaryResponse(upload));
    }

    if (!(upload.extractedText || "").trim()) {
      return res.status(400).json({
        message:
          "No readable text found in this document. Scanned PDFs or blank files cannot be summarized.",
      });
    }

    const finalSummary = await summarize(upload);
    if (finalSummary.summaryStatus === "partial")
      res.locals.failure = "partial_summary";
    return res.status(200).json(finalSummary);
  } catch (error) {
    res.locals.failure = "provider";
    if (error.statusCode === 503)
      return res.status(503).json({ message: "AI busy. Please retry." });
    const statusCode =
      error.status === 429
        ? 429
        : error.statusCode === 504
          ? 504
          : error.statusCode === 502
            ? 502
            : 500;
    const message =
      statusCode === 429
        ? "AI rate limit reached. Please wait a moment and try again."
        : statusCode === 504
          ? "AI request timed out. Please try again."
          : statusCode === 502
            ? "Could not complete the summary. Please retry."
            : "Failed to generate summary. Please try again.";

    return res.status(statusCode).json({ message });
  }
};
