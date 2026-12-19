import type { schemas } from "./middleware/validate.js";
import type { infer as Infer } from "zod";
export type QuizSubmission = Infer<typeof schemas.submission>;
export type ChatInput = Infer<typeof schemas.chat>;
export type Page = Infer<typeof schemas.page>;
export interface Processing {
  state: "complete" | "partial" | "empty" | "unknown";
  characters: number;
  totalPages?: number;
  processedPages?: number;
  failedPages?: number;
  skippedPages?: number;
  coverage?: number;
  warnings: string[];
}
