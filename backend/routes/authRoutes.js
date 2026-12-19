import { validate } from "../middleware/validate.js";
import { protect } from "../middleware/authMiddleware.js";
import { logout } from "../services/session.js";
import express from "express";

import { registerUser, loginUser } from "../controllers/authController.js";

const router = express.Router();

router.post("/register", validate("register"), registerUser);

router.post("/login", validate("login"), loginUser);

router.post("/logout", protect, logout);
export default router;
