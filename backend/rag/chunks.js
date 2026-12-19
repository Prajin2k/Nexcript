import { createHash } from "node:crypto";
import { setting } from "../utils/concurrency.js";
export const hash = (s) => createHash("sha256").update(s).digest("hex");
const stop = new Set(
  "a an the is what when which of it do does how explain about me and to that are in why its this page for from on or again".split(
    " ",
  ),
);
export const terms = (s) =>
  [
    ...new Set(
      (s.toLowerCase().match(/[\p{L}\p{M}\p{N}_+#]+/gu) || []).filter(
        (t) => !stop.has(t),
      ),
    ),
  ].slice(0, 180);
export const size = () => Math.max(160, setting("CHUNK_CHARS", 640, 1200));
export const overlap = () =>
  Math.min(setting("CHUNK_OVERLAP", 80, 300), Math.floor(size() / 3));
export const version = () => "sentence-v1-" + size() + "-" + overlap();
export function segments(doc) {
  const raw = doc.extractedText;
  if (!doc.pages?.length) return [{ page: null, method: "legacy", text: raw }];
  return doc.pages.map((p) => ({
    page: p.number,
    method: p.method,
    text: raw.slice(p.start, p.start + p.characters),
  }));
}
export function split(doc) {
  const chunks = [];
  for (const { text, page, method } of segments(doc)) {
    let offset = 0;
    while (offset < text.length) {
      let end = Math.min(offset + size(), text.length);
      if (end < text.length) {
        const part = text.slice(offset, end);
        const boundary = Math.max(
          part.lastIndexOf("\n"),
          part.lastIndexOf(". ") + 1,
          part.lastIndexOf("? ") + 1,
        );
        const cut = boundary > size() / 2 ? boundary : part.lastIndexOf(" ");
        if (cut > size() / 2) end = offset + cut;
      }
      const value = text.slice(offset, end).trim();
      if (value)
        chunks.push({
          text: value,
          page,
          method,
          position: chunks.length,
          hash: hash(value),
          terms: terms(value),
        });
      if (chunks.length > 2000)
        throw Object.assign(Error("Index size limit"), { statusCode: 400 });
      if (end === text.length) break;
      offset = end - overlap();
    }
  }
  return chunks;
}
