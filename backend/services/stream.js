import client from "../config/groq.js";
import { validateClaims } from "../rag/evidence.js";
// Emit only complete validated claims for RAG. Never expose unfinished JSON.
export async function generate(options, signal, upload, rows) {
  if (upload.language)
    options.messages[0].content +=
      " Write answer text in " +
      upload.language +
      " (Tanglish means Tamil in Latin script). Preserve exact quotes and technical names.";
  if (!upload.sendEvent)
    return client.chat.completions.create(options, { signal });
  const stream = await client.chat.completions.create(
    { ...options, stream: true },
    { signal },
  );
  let content = "",
    sent = 0,
    finished = false;
  for await (const chunk of stream) {
    signal.throwIfAborted();
    const part = chunk.choices[0];
    if (part?.finish_reason === "stop") finished = true;
    const delta = part?.delta?.content;
    if (!delta) continue;
    content += delta;
    if (content.length > 40000) throw Error("Response too long");
    if (!rows) {
      upload.sendEvent("delta", delta);
      continue;
    }
    const end = content.lastIndexOf("}");
    if (end < 0) continue;
    let list;
    try {
      list = JSON.parse(content.slice(0, end + 1) + "]");
    } catch {
      continue;
    }
    if (
      list.length > sent &&
      validateClaims(list, rows, upload).mode === "grounded"
    ) {
      for (const claim of list.slice(sent))
        upload.sendEvent("delta", (sent++ ? "\n\n" : "") + claim.text);
    }
  }
  if (!finished) throw Error("Incomplete generation");
  return { choices: [{ message: { content } }] };
}
