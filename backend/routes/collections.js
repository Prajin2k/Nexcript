import { Router } from "express";
import { protect } from "../middleware/authMiddleware.js";
import { paged } from "../middleware/validate.js";
import { Conversation } from "../models/Conversation.js";
import QuizResult from "../models/QuizResult.js";
import { listOwned } from "../services/documents.js";
import { reportPage } from "../services/pagination.js";
const router = Router();
const list =
  (...args) =>
  async (req, res) => {
    const [model, ...options] = args;
    const { items, total } = await listOwned(
      model,
      req.user._id,
      res.locals.pagination,
      ...options,
    );
    reportPage(res, total);
    res.json(items);
  };
router.get(
  "/conversations",
  protect,
  paged,
  list(
    Conversation,
    "count createdAt updatedAt",
    {},
    { updatedAt: -1, _id: -1 },
  ),
);
router.get(
  "/quiz-results",
  protect,
  paged,
  list(
    QuizResult,
    "file score total incorrect state percentage submittedAt createdAt",
    { state: { $ne: "pending" } },
  ),
);
export default router;
