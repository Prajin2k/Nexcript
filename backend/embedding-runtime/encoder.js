import { createRequire } from "node:module";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-node";
const require = createRequire(import.meta.url);
const tokenizer = new Tokenizer(
  require("@maycombhq/embed-model/tokenizer.json"),
  {},
);
const session = await ort.InferenceSession.create(
  require.resolve("@maycombhq/embed-model/model.onnx"),
  { intraOpNumThreads: 1, interOpNumThreads: 1 },
);
export async function encode(input, signal, count) {
  // Split unusually dense technical passages rather than dropping trailing tokens.
  const rows = [];
  input.forEach((text, i) => {
    const ids = tokenizer.encode(text).ids.slice(1, -1);
    for (let j = 0; j < ids.length; j += 254)
      rows.push({ i, ids: [101, ...ids.slice(j, j + 254), 102] });
  });
  count(rows.reduce((n, r) => n + r.ids.length, 0));
  const vectors = input.map(() => Array(384).fill(0));
  for (let j = 0; j < rows.length; j += 8) {
    signal.throwIfAborted();
    const batch = rows.slice(j, j + 8),
      width = Math.max(...batch.map((r) => r.ids.length));
    const tensor = (fn) =>
      new ort.Tensor(
        "int64",
        BigInt64Array.from(
          batch.flatMap(({ ids }) =>
            Array.from({ length: width }, (_, k) => BigInt(fn(ids, k))),
          ),
        ),
        [batch.length, width],
      );
    const result = await session.run({
      input_ids: tensor((ids, k) => ids[k] ?? 0),
      attention_mask: tensor((ids, k) => Number(k < ids.length)),
      token_type_ids: tensor(() => 0),
    });
    const data = result.last_hidden_state.data;
    batch.forEach(({ i, ids }, r) => {
      for (let k = 0; k < ids.length; k++)
        for (let d = 0; d < 384; d++)
          vectors[i][d] += data[(r * width + k) * 384 + d];
    });
  }
  return vectors;
}
