// @ts-check
import { z } from "zod";
const id = z.string().regex(/^[a-f0-9]{24}$/i);
const text = (/** @type {number} */ max) => z.string().trim().min(1).max(max);
const integer = (/** @type {number} */ max) =>
  z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.int().max(max));
const page = z.strictObject({
  page: integer(1000000).optional(),
  limit: integer(100).optional(),
});
const credentials = {
  email: text(254).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/),
  password: z.string().min(1).max(128),
};
const submission = z.union([
  z.strictObject({
    fileId: id,
    attemptId: id,
    answers: z
      .array(z.strictObject({ id: z.int().min(0).max(19), option: text(1000) }))
      .min(1)
      .max(20),
  }),
  z.strictObject({
    fileId: id,
    score: z.int().nonnegative(),
    total: z.int().positive().max(100),
  }),
]);

export const schemas = {
  login: z.strictObject(credentials),
  register: z.object({
    ...credentials,
    name: text(120).min(2),
    password: credentials.password.min(6),
  }),
  rename: z.strictObject({ title: text(255).regex(/^[^\x00-\x1f\x7f/\\]+$/u) }),
  chat: z.strictObject({
    question: text(2000),
    requestId: z.uuid().optional(), thread:id.optional(),stream:z.boolean().optional(),language:z.enum(["English","Tamil","Tanglish"]).optional(),
  }),
  notes: z.strictObject({ fileId: id, aiNotes: z.string().max(50000) }),
  translate: z.strictObject({ text: text(10000), language: text(32) }),
  quiz: z.strictObject({
    difficulty: text(20)
      .toLowerCase()
      .pipe(z.enum(["easy", "moderate", "hard"]))
      .optional(),
  }),
  submission,
  page,
  params: z.object({ id }),
  empty: z.strictObject({}),
  preview: z.strictObject({
    download: z.enum(["0", "1", "true", "false"]).optional(),
  }),
};

/** @param {keyof typeof schemas} name
 * @param {"query"|"params"|"body"} [source] */
export function validate(name, source = "body") {
  /** @type {import("express").RequestHandler} */
  const handler = (req, res, next) => {
    const result = schemas[name].safeParse(req[source] ?? {});
    if (!result.success) {
      res.status(400).json({ message: "Invalid request " + source + "." });
      return;
    }
    if (source === "body") req.body = result.data;
    if (name === "page") res.locals.pagination = result.data;
    next();
  };
  return handler;
}
export const ownedId = validate("params", "params");
export const paged = validate("page", "query");
