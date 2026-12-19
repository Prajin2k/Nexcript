import { setting } from "../utils/concurrency.js";
import OpenAI from "openai";
import { env } from "./env.js";

export const DEFAULT_AI_MODEL = "openai/gpt-oss-120b";

let cachedClient = null;

/**
 * Lazily creates and caches the Groq OpenAI-compatible client.
 * Avoids ESM import-order issues with dotenv.
 */
export const getGroqClient = () => {
  if (cachedClient) return cachedClient;

  if (!env.GROQ_API_KEY) {
    throw new Error("GROQ_API_KEY is missing");
  }

  cachedClient = new OpenAI({
    apiKey: env.GROQ_API_KEY,
    baseURL: "https://api.groq.com/openai/v1",
    timeout: setting("PROVIDER_MS", 30000),
    maxRetries: 0, // Managed explicitly by withRetryAndTimeout
  });

  return cachedClient;
};

// Backwards-compatible default proxy export so existing imports continue to work safely
const clientProxy = {
  chat: {
    completions: {
      create: (...args) => getGroqClient().chat.completions.create(...args),
    },
  },
};

export default clientProxy;
