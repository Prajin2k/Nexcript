import { bounded, setting } from "./concurrency.js";
import { setTimeout as sleep } from "node:timers/promises";
const DEFAULT_TIMEOUT_MS = 30000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BASE_DELAY_MS = 600;

export const isRetryableError = (error) => {
  if (!error) return false;
  const status = error.status || error.statusCode || error.response?.status;

  // Never retry permanent auth/validation/not-found errors
  if (status && [400, 401, 403, 404, 422].includes(status)) {
    return false;
  }

  // Retry rate limits and server errors
  if (status && (status === 429 || (status >= 500 && status <= 599))) {
    return true;
  }

  const code = error.code || "";
  if (
    [
      "ETIMEDOUT",
      "ECONNRESET",
      "ECONNABORTED",
      "ENOTFOUND",
      "EAI_AGAIN",
    ].includes(code)
  ) {
    return true;
  }

  const msg = String(error.message || "").toLowerCase();
  return (
    msg.includes("timeout") ||
    msg.includes("rate limit") ||
    msg.includes("temporarily unavailable")
  );
};

export const withTimeout = (promise, timeoutMs = DEFAULT_TIMEOUT_MS) => {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error("Request timed out");
      err.code = "ETIMEDOUT";
      err.statusCode = 504;
      reject(err);
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
};

export const withRetryAndTimeout = async (
  fn,
  {
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal,
    maxRetries = DEFAULT_MAX_RETRIES,
    baseDelayMs = DEFAULT_BASE_DELAY_MS,
  } = {},
) => {
  let lastError;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const result = await bounded(
        fn,
        setting("PROVIDER_MS", timeoutMs),
        signal,
      );
      if (
        result?.choices &&
        (!result.choices[0]?.message?.content?.trim() ||
          ["length", "content_filter"].includes(
            result.choices[0]?.finish_reason,
          ))
      ) {
        throw Object.assign(new Error("Incomplete output"), {
          code: "INCOMPLETE_OUTPUT",
        });
      }
      return result;
    } catch (error) {
      signal?.throwIfAborted();
      lastError = error;
      const shouldRetry = attempt < maxRetries && isRetryableError(error);

      if (!shouldRetry) {
        throw error;
      }

      const retryAfter = Number(
        error.headers?.get?.("retry-after") ?? error.headers?.["retry-after"],
      );
      if (retryAfter > 10) throw error;
      const delay = Math.max(
        baseDelayMs * Math.pow(2, attempt),
        (retryAfter || 0) * 1000,
      );
      await sleep(delay + Math.random() * baseDelayMs, undefined, { signal });
    }
  }

  throw lastError;
};

export const extractJsonFromLLM = (rawText) => {
  if (typeof rawText !== "string" || !rawText.trim()) {
    throw new Error("Empty AI response");
  }

  let cleaned = rawText.trim();

  // Strip markdown code fences if present
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }

  // First try direct parse
  try {
    return JSON.parse(cleaned);
  } catch {
    // Attempt extracting the outermost JSON array or object
    const firstBracket = cleaned.indexOf("[");
    const lastBracket = cleaned.lastIndexOf("]");
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      return JSON.parse(cleaned.slice(firstBracket, lastBracket + 1));
    }

    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }

    throw new Error("AI response did not contain valid JSON");
  }
};

export const validateQuizItems = (data) => {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("Invalid quiz format received from AI");
  }

  const normalized = data
    .filter(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof item.question === "string" &&
        item.question.trim().length > 0 &&
        Array.isArray(item.options) &&
        item.options.length >= 2 &&
        item.options.every(
          (opt) => typeof opt === "string" && opt.trim().length > 0,
        ) &&
        typeof item.answer === "string" &&
        item.answer.trim().length > 0,
    )
    .map((item) => ({
      question: item.question.trim(),
      options: item.options.map((opt) => opt.trim()),
      answer: item.answer.trim(),
    }));

  const unique = (values) =>
    new Set(values.map((v) => v.toLowerCase())).size === values.length;
  if (
    normalized.length !== data.length ||
    data.length > 20 ||
    !unique(normalized.map((q) => q.question)) ||
    normalized.some(
      (q) =>
        !unique(q.options) ||
        q.options.length > 8 ||
        !q.options.includes(q.answer) ||
        q.question.length > 2000 ||
        q.options.some((o) => o.length > 1000),
    )
  ) {
    throw new Error("AI returned no valid quiz questions");
  }

  return normalized;
};

export const validateFlashcards = (data) => {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("Invalid flashcard format received from AI");
  }

  const normalized = data
    .filter(
      (item) =>
        item &&
        typeof item === "object" &&
        typeof item.question === "string" &&
        item.question.trim().length > 0 &&
        typeof item.answer === "string" &&
        item.answer.trim().length > 0,
    )
    .map((item) => ({
      question: item.question.trim(),
      answer: item.answer.trim(),
    }));

  if (normalized.length === 0) {
    throw new Error("AI returned no valid flashcards");
  }

  return normalized;
};

export const sanitizePromptText = (text, maxLength = 18000) => {
  if (typeof text !== "string") return "";
  return text
    .replace(/\0/g, "")
    .replace(
      /(?:gsk_|sk-)[A-Za-z0-9_-]{16,}|(?:JWT_SECRET|MONGO_URI|API_KEY|PASSWORD)\s*[:=]\s*\S+|mongodb(?:\+srv)?:\/\/\S+/gi,
      "[redacted]",
    )
    .slice(0, maxLength)
    .trim();
};

export const ALLOWED_LANGUAGES = new Set([
  "English",
  "Tamil","Tanglish",
  "Hindi",
  "French",
  "Spanish",
  "German",
  "Japanese",
  "Chinese",
  "Arabic",
  "Portuguese",
]);

export const ALLOWED_DIFFICULTIES = new Set(["easy", "moderate", "hard"]);
