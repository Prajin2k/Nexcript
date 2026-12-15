import { chunkText } from "../services/chunkService.js";
import { generateAISummary } from "../services/aiService.js";
import { findOwnedUpload } from "../utils/authz.js";

const MAX_CHUNKS = 20; // Prevents excessive API calls / runaway latency on huge PDFs
const TOTAL_DEADLINE_MS = 60000;

// In-flight deduplication map prevents concurrent duplicate summary calls for the same document
const inFlightSummaries = new Map();

const computeSummary = async (upload) => {
  const deadline = Date.now() + TOTAL_DEADLINE_MS;
  const extractedText = (upload.extractedText || "").trim();

  const allChunks = chunkText(extractedText, 6000);
  const chunks = allChunks.slice(0, MAX_CHUNKS);

  const batchSize = 2;
  const summaries = [];

  for (let i = 0; i < chunks.length; i += batchSize) {
    if (Date.now() > deadline) {
      const err = new Error("Summary generation timed out. Please try again.");
      err.statusCode = 504;
      throw err;
    }

    const batch = chunks.slice(i, i + batchSize);

    const batchResults = await Promise.all(
      batch.map(async (chunk) => {
        if (!chunk || chunk.trim().length < 20) return "";
        try {
          return await generateAISummary(chunk);
        } catch (error) {
          console.error(
            "Summary chunk failed:",
            error.message || "Unknown AI error"
          );
          return "";
        }
      })
    );

    summaries.push(...batchResults.filter(Boolean));

    if (i + batchSize < chunks.length && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }

  if (summaries.length === 0) {
    const err = new Error(
      "Failed to generate summary from AI service. Please try again."
    );
    err.statusCode = 502;
    throw err;
  }

  let finalSummary = "";

  if (summaries.length === 1) {
    finalSummary = summaries[0];
  } else {
    const combined = summaries.join("\n");
    const finalChunks = chunkText(combined, 6000).slice(0, 5);

    const refinedParts = [];
    for (const chunk of finalChunks) {
      if (Date.now() > deadline) break;
      const refined = await generateAISummary(chunk);
      if (refined) refinedParts.push(refined);
    }

    finalSummary = refinedParts.join("\n").trim() || summaries.join("\n");
  }

  if (allChunks.length > MAX_CHUNKS) {
    finalSummary +=
      "\n\n*Note: Summary was generated from the first portion of this very large document.*";
  }

  upload.summary = finalSummary;
  await upload.save();

  return finalSummary;
};

export const generateSummary = async (req, res) => {
  try {
    const { id } = req.params;

    const upload = await findOwnedUpload(id, req.user._id, res);
    if (!upload) return;

    // Preserve summary caching
    if (upload.summary && upload.summary.trim()) {
      return res.status(200).json({
        summary: upload.summary,
      });
    }

    if (!(upload.extractedText || "").trim()) {
      return res.status(400).json({
        message:
          "No readable text found in this document. Scanned PDFs or blank files cannot be summarized.",
      });
    }

    const key = String(upload._id);
    let pending = inFlightSummaries.get(key);
    if (!pending) {
      pending = computeSummary(upload).finally(() => {
        inFlightSummaries.delete(key);
      });
      inFlightSummaries.set(key, pending);
    }

    const finalSummary = await pending;

    return res.status(200).json({
      summary: finalSummary,
    });
  } catch (error) {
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
            ? error.message
            : "Failed to generate summary. Please try again.";

    return res.status(statusCode).json({ message });
  }
};
