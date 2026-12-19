import Upload from "../models/Upload.js";
import Chunk from "../models/Chunk.js";
import { segments, hash } from "./chunks.js";
// Reopen the current owned source. A matching substring is provenance, not entailment.
export async function verify(user, files, refs) {
  if (!Array.isArray(refs) || refs.length > 16) return false;
  const allowed = new Set(files.map(String));
  for (const file of new Set(refs.map((c) => c.document))) {
    if (!allowed.has(file)) return false;
    const group = refs.filter((c) => c.document === file);
    const d = await Upload.findOne({ _id: file, user })
      .select(
        "revision indexing" +
          (group.some((c) => !c.chunk) ? " extractedText +pages" : ""),
      )
      .lean();
    if (!d) return false;
    const chunks = group.filter((c) => c.chunk);
    const rows =
      chunks.length && d.revision
        ? await Chunk.find({
            _id: { $in: chunks.map((c) => c.chunk) },
            user,
            file,
            revision: d.revision,
            model: d.indexing?.model,
            status: "ready",
          })
            .select("text page method")
            .lean()
        : [];
    for (const c of group) {
      if (
        typeof c.excerpt !== "string" ||
        c.excerpt.trim().length < 8 ||
        c.excerpt.length > 400
      )
        return false;
      const source = c.chunk
        ? rows.find((r) => String(r._id) === c.chunk)
        : segments(d).find((p) => p.page === c.page);
      if (
        !source ||
        source.page !== c.page ||
        source.method !== c.method ||
        !source.text.includes(c.excerpt)
      )
        return false;
      if (
        c.chunk
          ? !c.revision || d.revision !== c.revision
          : c.revision !== hash(source.text) || !!d.revision
      )
        return false;
    }
  }
  return true;
}
