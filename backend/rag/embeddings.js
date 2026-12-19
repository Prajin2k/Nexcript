import { createSemaphore } from "../utils/concurrency.js";
import { sanitizePromptText, withRetryAndTimeout } from "../utils/aiHelpers.js";
const limiter = createSemaphore(1, 12, 8000, 30000);
export const stats = { calls: 0, texts: 0, tokens: 0 };
export const model = () =>
  process.env.EMBED_PROVIDER === "local"
    ? "minilm-l6-v2-751bff3-384"
    : process.env.EMBED_PROVIDER === "http" && process.env.EMBED_MODEL
      ? "http-" + process.env.EMBED_MODEL + "-384"
      : null;
export function normalize(row) {
  if (!Array.isArray(row) || row.length !== 384 || !row.every(Number.isFinite))
    throw Error("Invalid embedding");
  const norm = Math.hypot(...row);
  if (!norm || !Number.isFinite(norm)) throw Error("Invalid norm");
  return row.map((n) => n / norm);
}
export async function embed(input, parent) {
  if (
    !model() ||
    !input.length ||
    input.length > 8 ||
    input.some((s) => !s.trim() || s.length > 2048)
  )
    throw Error("Invalid embedding request");
  input = input.map((s) => sanitizePromptText(s, 2048));
  return limiter.run(
    (signal) =>
      withRetryAndTimeout(
        async (attempt) => {
          stats.calls++;
          stats.texts += input.length;
          let rows;
          if (process.env.EMBED_PROVIDER === "local") {
            const { encode } = await import("../embedding-runtime/encoder.js");
            rows = await encode(input, attempt, (n) => {
              stats.tokens += n;
            });
          } else {
            const url = new URL(process.env.EMBED_URL);
            if (url.protocol !== "https:" || url.username || url.password)
              throw Error("Secure endpoint required");
            const r = await fetch(url, {
              method: "POST",
              redirect: "error",
              signal: attempt,
              headers: {
                "content-type": "application/json",
                ...(process.env.EMBED_KEY
                  ? { authorization: "Bearer " + process.env.EMBED_KEY }
                  : {}),
              },
              body: JSON.stringify({ model: process.env.EMBED_MODEL, input }),
            });
            if (!r.ok)
              throw Object.assign(Error("Embedding service unavailable"), {
                status: r.status,
                headers: r.headers,
              });
            const data = await r.json();
            if (Number.isFinite(data.usage?.total_tokens))
              stats.tokens += data.usage.total_tokens;
            rows = data.data
              .sort((a, b) => a.index - b.index)
              .map((item, i) => (item.index === i ? item.embedding : null));
          }
          if (rows.length !== input.length) throw Error("Missing vectors");
          return rows.map(normalize);
        },
        { signal, timeoutMs: 15000, maxRetries: 1 },
      ),
    parent,
  );
}
