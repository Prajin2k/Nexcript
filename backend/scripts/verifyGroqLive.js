import client, { DEFAULT_AI_MODEL } from "../config/groq.js";
import {
  extractJsonFromLLM,
  validateQuizItems,
  validateFlashcards,
} from "../utils/aiHelpers.js";

const SAMPLE_DOC =
  "Node.js is a cross-platform JavaScript runtime built on Chrome's V8 engine. It uses an event-driven, non-blocking I/O model that makes it lightweight and efficient for scalable network applications.";

const run = async () => {
  const results = {};

  // 1. Summary
  let t = Date.now();
  const sum = await client.chat.completions.create({
    model: DEFAULT_AI_MODEL,
    messages: [
      { role: "system", content: "Summarize in 2 concise bullet points." },
      { role: "user", content: SAMPLE_DOC },
    ],
    max_tokens: 700,
    temperature: 0.3,
  });
  results.summary = {
    ok: Boolean(sum.choices[0]?.message?.content?.trim()),
    latencyMs: Date.now() - t,
    finishReason: sum.choices[0]?.finish_reason,
  };

  // 2. Translation
  t = Date.now();
  const tr = await client.chat.completions.create({
    model: DEFAULT_AI_MODEL,
    messages: [
      { role: "system", content: "Translate into French. Return ONLY translated text." },
      { role: "user", content: "Node.js is a fast JavaScript runtime." },
    ],
    max_tokens: 2000,
    temperature: 0.2,
  });
  results.translation = {
    ok: Boolean(tr.choices[0]?.message?.content?.trim()),
    latencyMs: Date.now() - t,
    finishReason: tr.choices[0]?.finish_reason,
  };

  // 3. Quiz JSON
  t = Date.now();
  const qz = await client.chat.completions.create({
    model: DEFAULT_AI_MODEL,
    messages: [
      {
        role: "system",
        content:
          'Generate 2 MCQ questions as ONLY valid JSON array: [{"question":"...","options":["a","b","c","d"],"answer":"a"}]',
      },
      { role: "user", content: SAMPLE_DOC },
    ],
    max_tokens: 1800,
    temperature: 0.4,
  });
  const quizParsed = validateQuizItems(
    extractJsonFromLLM(qz.choices[0]?.message?.content || "")
  );
  results.quiz = {
    ok: quizParsed.length > 0,
    count: quizParsed.length,
    latencyMs: Date.now() - t,
  };

  // 4. Flashcards JSON
  t = Date.now();
  const fc = await client.chat.completions.create({
    model: DEFAULT_AI_MODEL,
    messages: [
      {
        role: "system",
        content:
          'Generate 2 flashcards as ONLY valid JSON array: [{"question":"...","answer":"..."}]',
      },
      { role: "user", content: SAMPLE_DOC },
    ],
    max_tokens: 1800,
    temperature: 0.3,
  });
  const cardsParsed = validateFlashcards(
    extractJsonFromLLM(fc.choices[0]?.message?.content || "")
  );
  results.flashcards = {
    ok: cardsParsed.length > 0,
    count: cardsParsed.length,
    latencyMs: Date.now() - t,
  };

  // 5. Document Chat
  t = Date.now();
  const ch = await client.chat.completions.create({
    model: DEFAULT_AI_MODEL,
    messages: [
      { role: "system", content: "Answer concisely using the document." },
      { role: "user", content: `DOC: ${SAMPLE_DOC}\nQUESTION: What engine powers Node.js?` },
    ],
    max_tokens: 1200,
    temperature: 0.3,
  });
  results.chat = {
    ok: (ch.choices[0]?.message?.content || "").includes("V8"),
    latencyMs: Date.now() - t,
  };

  console.log(JSON.stringify({ model: DEFAULT_AI_MODEL, results }, null, 2));
};

run().catch((err) => {
  console.error("Live AI verification failed:", err.message);
  process.exit(1);
});
