import { segments, hash } from "./chunks.js";
import { chunkText } from "../services/chunkService.js";
import { generateAISummary } from "../services/aiService.js";
import Upload from "../models/Upload.js";
import { DEFAULT_AI_MODEL } from "../config/groq.js";
import { fail } from "../services/jobs.js";

export function sections(doc) {
  const rows = [];
  let value = "",
    pages = [];
  function flush() {
    if (value.trim()) rows.push({ value, pages });
    value = "";
    pages = [];
  }
  for (const { page, text } of segments(doc)) {
    if (!text.trim()) continue;
    for (const block of chunkText(text, 5600)) {
      if (value.length + block.length > 5900) flush();
      value += (page ? "\nPage " + page + "\n" : "\n") + block;
      if (page) pages.push(page);
    }
  }
  flush();
  return rows;
}
export async function summarizeAll(
  doc,
  signal,
  progress,
  match,
  generate = generateAISummary,
) {
  const parts = sections(doc);
  if (parts.length > 120)
    throw fail(400, "Document exceeds summarization budget.");
  const cache = new Map((doc.summaryParts || []).map((p) => [p.hash, p.text]));
  const missing = [],
    covered = new Set(),
    outputs = [];
  await progress({ total: parts.length, done: 0, stage: "summarizing" });
  for (const [index, part] of parts.entries()) {
    signal.throwIfAborted();
    const key = hash(DEFAULT_AI_MODEL + "-v1-" + part.value);
    let text = cache.get(key);
    if (!text) {
      try {
        text = await generate(part.value, signal);
      } catch (err) {
        signal.throwIfAborted();
        if ([429, 401, 403].includes(err.status) || err.statusCode === 503)
          throw err;
      }
      if (text) {
        cache.set(key, text);
        if (
          !(
            await Upload.updateOne(match, {
              $push: {
                summaryParts: { $each: [{ hash: key, text }], $slice: -120 },
              },
            })
          ).matchedCount
        )
          throw fail(409, "Cancelled");
      }
    }
    if (text) {
      outputs.push(text);
      part.pages.forEach((n) => covered.add(n));
    } else missing.push(index + 1);
    await progress({ done: index + 1 });
  }
  if (!outputs.length) throw Error("No summary available");
  let result = outputs.join("\n");
  await progress({ stage: "combining" });
  for (let round = 0; round < 4 && outputs.length > 1; round++) {
    const smaller = [];
    for (const part of chunkText(result, 6000)) {
      signal.throwIfAborted();
      const response = await generate(part, signal);
      if (!response) throw Error("Incomplete reduction");
      smaller.push(response);
    }
    const next = smaller.join("\n");
    if (next.length >= result.length) break;
    result = next;
    if (smaller.length === 1) break;
  }
  const summaryStatus =
    missing.length || doc.processing.state === "partial"
      ? "partial"
      : doc.processing.state === "complete"
        ? "complete"
        : "unknown";
  return {
    summary: result,
    summaryStatus,
    summaryJob: {
      state: "ready",
      done: parts.length,
      total: parts.length,
      missing,
      pages: [...covered],
    },
  };
}
