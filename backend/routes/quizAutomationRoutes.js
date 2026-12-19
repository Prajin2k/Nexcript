import express from "express";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// Placeholder route secured with authentication; external webhook removed in Phase 1
router.post("/result", protect, (req, res) => {
  return res.status(200).json({
    message:
      "Quiz automation endpoint is disabled pending Phase 2 configuration.",
  });
});

export default router;
