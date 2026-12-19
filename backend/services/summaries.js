import { bounded, setting } from "../utils/concurrency.js";
import { summaryResponse } from "./coverage.js";
import { chunkText } from "./chunkService.js";
import { generateAISummary } from "./aiService.js";
import { setTimeout as sleep } from "node:timers/promises";

const MAX_CHUNKS = 20; // Prevents excessive API calls / runaway latency on huge PDFs
const TOTAL_DEADLINE_MS = setting("SUMMARY_MS", 60000);

// In-flight deduplication map prevents concurrent duplicate summary calls for the same document
const inFlightSummaries = new Map();

const computeSummary = async (upload, signal) => {
  const deadline = Date.now() + TOTAL_DEADLINE_MS;
  const extractedText = (upload.extractedText || "").trim();

  const allChunks = chunkText(extractedText, 6000);
  const chunks = allChunks.slice(0, MAX_CHUNKS);

  const batchSize = 2;
  const summaries = [];
  let failure;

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
          return await generateAISummary(chunk, signal);
        } catch (error) {
          failure = error;
          if (error.statusCode === 503 || error.status === 429) throw error;
          return "";
        }
      }),
    );

    summaries.push(...batchResults.filter(Boolean));

    if (i + batchSize < chunks.length && Date.now() < deadline) {
      await sleep(600, undefined, { signal });
    }
  }

  if (summaries.length === 0) {
    if (failure) throw failure;
    const err = new Error(
      "Failed to generate summary from AI service. Please try again.",
    );
    err.statusCode = 502;
    throw err;
  }

  let finalSummary = summaries.join("\n");
  if (summaries.length > 1 && finalSummary.length <= 30000) {
    const refined = [];
    for (const chunk of chunkText(finalSummary, 6000)) {
      const part = await generateAISummary(chunk, signal);
      if (part) refined.push(part);
    }
    if (refined.length === Math.ceil(finalSummary.length / 6000))
      finalSummary = refined.join("\n");
  }
  signal.throwIfAborted();
  upload.summaryStatus =
    summaries.length < allChunks.length ||
    upload.processing?.state === "partial"
      ? "partial"
      : upload.processing?.state === "complete"
        ? "complete"
        : "unknown";
  upload.summary = finalSummary;
  await upload.save();
  return summaryResponse(upload);
};

export function summarize(upload) {
  const key = String(upload._id);
  let pending = inFlightSummaries.get(key);
  if (!pending) {
    pending = bounded(
      (signal) => computeSummary(upload, signal),
      TOTAL_DEADLINE_MS,
    ).finally(() => {
      inFlightSummaries.delete(key);
    });
    inFlightSummaries.set(key, pending);
  }

  return pending;
}
