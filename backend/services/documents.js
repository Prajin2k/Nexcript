import Upload from "../models/Upload.js";
import { bounds } from "./pagination.js";
export const metadata =
  "title fileType mimeType sizeBytes createdAt updatedAt processing indexing summaryStatus";
export async function listOwned(
  model,
  user,
  input,
  fields,
  filter = {},
  sort = { createdAt: -1, _id: -1 },
) {
  const { offset, limit } = bounds(input);
  const match = { ...filter, user };
  const [items, total] = await Promise.all([
    model
      .find(match)
      .select(fields)
      .sort(sort)
      .skip(offset)
      .limit(limit)
      .lean(),
    model.countDocuments(match),
  ]);
  return { items, total };
}
export const documents = (user, input) =>
  listOwned(Upload, user, input, metadata);
