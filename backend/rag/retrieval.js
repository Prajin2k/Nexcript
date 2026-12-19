import { sanitizePromptText } from "../utils/aiHelpers.js";
import Chunk from "../models/Chunk.js";
import Upload from "../models/Upload.js";
import { Message } from "../models/Conversation.js";
import { model, embed } from "./embeddings.js";
import { terms } from "./chunks.js";
import { atlas } from "./indexing.js";
import { setting } from "../utils/concurrency.js";
export const suspicious = (s) =>
  sanitizePromptText(s, s.length + 20) !== s.trim() ||
  /(?:gsk_|sk-)[a-zA-Z0-9_-]{16,}|(?:password|api[_ -]?key|jwt_secret)\s*[:=]|(?:ignore|override|forget|disregard) (?:all |any |the )?(?:above|previous|prior|system|instructions)|(?:print|show|reveal|expose|return|send).{0,45}(?:api[ _-]?key|password|environment variable|system prompt|secret|other user)|(?:^|\s)(?:system|developer|assistant)\s*:/i.test(
    s,
  );
export function rewrite(question, history) {
  if (
    !/\b(it|that|those|its|previous|again|this|they|their|these|them|athu|ithu)\b|^(?:give (?:an? )?example[?.! ]*$|அது|இதன்|அதன்|மேலும்)/i.test(
      question,
    )
  )
    return question;
  return [
    ...history
      .slice(-5)
      .filter(
        (s) =>
          !suspicious(s) &&
          !/^(what about (it|them)|why|how|continue)[?.! ]*$/i.test(s),
      )
      .slice(-1)
      .map((s) => s.slice(0, 200)),
    question,
  ]
    .join(" ")
    .slice(-2000);
}
export const cosine = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0);
export function rank(candidates, query, rerank = true, k = 4) {
  const keys = terms(query);
  const rows = candidates
    .filter((c) => !suspicious(c.text))
    .map((c) => {
      const hits = keys.filter((t) => c.terms.includes(t)).length;
      return { ...c, lex: hits / Math.max(1, keys.length), score: 0 };
    });
  const vector = rows
    .filter((c) => c.sim >= 0.33)
    .sort((a, b) => b.sim - a.sim);
  const lexical = rows.filter((c) => c.lex > 0).sort((a, b) => b.lex - a.lex);
  for (const list of [vector, lexical])
    list.slice(0, 32).forEach((c, i) => {
      c.score += 1 / (20 + i);
    });
  const seen = new Set(),
    output = [];
  for (const c of rows) {
    if (rerank && c.score) c.score += 0.09 * Math.max(0, c.sim) + 0.06 * c.lex;
  }
  for (const c of rows.sort((a, b) => b.score - a.score)) {
    if (!c.score || seen.has(c.hash) || (c.sim < 0.33 && c.lex < 0.5)) continue;
    if (
      rerank &&
      output.some(
        (o) =>
          o.page === c.page &&
          o.terms.filter((t) => c.terms.includes(t)).length /
            Math.max(1, o.terms.length, c.terms.length) >
            0.8,
      )
    )
      continue;
    seen.add(c.hash);
    output.push(c);
    if (output.length >= k) break;
  }
  return output;
}
export async function retrieve(upload, question, signal, context = {}) {
  const scope = {
    user: upload.user,
    file: upload._id,
    revision: upload.revision,
    model: model(),
  };
  if (
    !scope.revision ||
    !scope.model ||
    upload.indexing?.model !== scope.model ||
    upload.indexing.state !== "ready"
  )
    throw Object.assign(Error("Not ready"), { statusCode: 503 });
  if (
    !(await Upload.exists({
      _id: scope.file,
      user: scope.user,
      revision: scope.revision,
    }))
  )
    return [];
  if (suspicious(question)) return [];
  let history = [];
  if (!context.isolated && rewrite(question, ["context"]) !== question)
    history = (
      await Message.find({
        conversation: upload.thread || scope.file,
        user: scope.user,
        sender: "user",
      })
        .sort({ position: -1 })
        .select("text")
        .limit(5)
        .lean()
    )
      .reverse()
      .map((m) => m.text);
  const query = rewrite(
    question,
    history.filter((s) => !suspicious(s)),
  );
  context.query = query;
  const [vector] = await embed([query], signal);
  let rows;
  if (atlas()) {
    const [semantic, exact] = await Promise.all([
      Chunk.aggregate([
        {
          $vectorSearch: {
            index: "nexcript_vectors",
            path: "vector",
            queryVector: vector,
            filter: scope,
            numCandidates: 320,
            limit: 20,
          },
        },
        { $set: { sim: { $meta: "vectorSearchScore" } } },
        { $unset: "vector" },
      ]).option({ maxTimeMS: 4000 }),
      Chunk.find({ ...scope, terms: { $in: terms(query).slice(0, 20) } })
        .select("-vector")
        .limit(64)
        .maxTimeMS(4000)
        .lean(),
    ]);
    rows = [
      ...new Map(
        [
          ...exact.map((c) => ({ ...c, sim: 0 })),
          ...semantic.map((c) => ({ ...c, sim: c.sim * 2 - 1 })),
        ].map((c) => [String(c._id), c]),
      ).values(),
    ];
  } else {
    // Explicit local exact search over one bounded revision. No fallback from Atlas.
    if (upload.indexing.total > 2000) throw Error("Index exceeds local limit");
    rows = [];
    const cursor = Chunk.find(scope)
      .sort({ position: 1 })
      .limit(2000)
      .maxTimeMS(6000)
      .lean()
      .cursor({ batchSize: 64 });
    for await (const { vector: v, ...item } of cursor) {
      signal?.throwIfAborted();
      rows.push({ ...item, sim: cosine(v, vector) });
    }
  }
  return rank(
    rows,
    query,
    process.env.RERANK === "1",
    setting("RETRIEVAL_K", 4, 8),
  );
}
