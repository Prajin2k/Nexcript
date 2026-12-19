import research from "./routes/research.js";
import learning from "./routes/learning.js";
import workspace from "./routes/workspace.js";
import { setting } from "./utils/concurrency.js";
import {closeQueue} from "./config/queue.js";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { trace } from "./middleware/trace.js";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

import { env, validateEnv } from "./config/env.js";
import connectDB from "./config/db.js";
import { terminateActiveOCRWorkers } from "./services/ocrService.js";
import documentRoutes from "./routes/documentRoutes.js";
import collections from "./routes/collections.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import aiRoutes from "./routes/aiRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import quizRoutes from "./routes/quizRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import historyRoutes from "./routes/historyRoutes.js";
import flashcardRoutes from "./routes/flashcardRoutes.js";
import quizResultRoutes from "./routes/quizResultRoutes.js";
import translationRoutes from "./routes/translationRoutes.js";
import quizAutomationRoutes from "./routes/quizAutomationRoutes.js";
import errorHandler from "./middleware/errorMiddleware.js";

export const createApp = () => {
  const app = express();

  // Configurable reverse proxy hops (Render/Railway/Vercel)
  app.set("trust proxy", env.TRUST_PROXY);

  // Security headers
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          "default-src": ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: "cross-origin" },
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.use(trace);
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
  });

  // CORS allowlist: allow localhost only outside production
  const devOrigins =
    env.NODE_ENV === "production"
      ? []
      : [
          "http://localhost:5173",
          "http://localhost:4173",
          "http://127.0.0.1:5173",
        ];

  const allowedOrigins = [
    ...devOrigins,
    ...env.FRONTEND_URL.split(",")
      .map((s) => s.trim().replace(/\/+$/, ""))
      .filter(Boolean),
  ];

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        const err = new Error("Origin not allowed by CORS policy.");
        err.statusCode = 403;
        return callback(err, false);
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Request-ID"],
      exposedHeaders: [
        "X-Request-ID",
        "X-Page",
        "X-Page-Size",
        "X-Total-Count",
        "Retry-After",
      ],
    }),
  );

  // Rate limiters
  const policy = (name, max) =>
    rateLimit({
      windowMs: 900000,
      max: setting("LIMIT_" + name, max, 10000),
      standardHeaders: true,
      legacyHeaders: false,
      message: { message: "Too many requests. Please try again later." },
    });
  const globalLimiter = policy("GLOBAL", 150);
  const authLimiter = policy("AUTH", 25);
  const aiLimiter = policy("AI", 40);
  const readLimiter = policy("READ", 100);
  const uploadLimiter = policy("UPLOAD", 20);
  const translationLimiter = policy("TRANSLATE", 40);
  app.use(globalLimiter);
  app.use((req, res, next) => {
    const ctrl = new AbortController();
    req.operationSignal = ctrl.signal;
    res.once("close", () => {
      if (!res.writableEnded) ctrl.abort();
    });
    next();
  });

  // Body parsing with size limits
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));

  // Liveness & readiness health checks (never expose secrets)
  app.get("/api/health", (req, res) => {
    res.status(200).json({ status: "ok" });
  });

  app.get("/api/ready", (req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      status: dbReady ? "ready" : "not_ready",
      database: dbReady ? "connected" : "disconnected",
    });
  });

  // Routes (unauthenticated /uploads static serving removed)
  app.use("/api/auth", authLimiter, authRoutes);
  app.use(
    "/api/upload",
    (req, res, next) =>
      (req.method === "GET" || req.method === "HEAD"
        ? readLimiter
        : uploadLimiter)(req, res, next),
    uploadRoutes,
  );
  app.use("/api/ai/summary", aiLimiter);
  app.use("/api/ai", aiRoutes);
  app.use("/api/ai/translate", translationLimiter);
  app.use("/api/ai", translationRoutes);
  app.use("/api/quiz", aiLimiter, quizRoutes);
  app.use("/api/quiz-results", quizResultRoutes);
  app.use("/api/quiz-automation", quizAutomationRoutes);
  app.use(
    "/api/chat",
    (req, res, next) =>
      (req.method === "GET" ? readLimiter : aiLimiter)(req, res, next),
    chatRoutes,
  );
  app.post("/api/documents/:id/reindex",policy("REINDEX",10));
  app.post("/api/research",aiLimiter);
  app.use("/api/research",readLimiter,research);
  app.post(["/api/learning/notes","/api/learning/exams"],aiLimiter);
  app.use("/api/learning",readLimiter,learning);
  app.use("/api/workspace", readLimiter, workspace);
  app.use("/api/documents", readLimiter, documentRoutes);
  app.use("/api/history", readLimiter, historyRoutes);
  app.use("/api", collections);
  app.use("/api/flashcards", aiLimiter, flashcardRoutes);

  // 404 handler for unknown routes
  app.use((req, res) => {
    res.status(404).json({ message: "Route not found." });
  });

  // Centralized error handler
  app.use(errorHandler);

  return app;
};

const app = createApp();

// Start server only when executed directly (allows importing app in tests)
const __filename = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  validateEnv();
  connectDB();

  const PORT = env.PORT;
  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT} (${env.NODE_ENV})`);
  });

  const gracefulShutdown = async (signal) => {
    console.log(`Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      try {
        await closeQueue();
        await terminateActiveOCRWorkers();
        if (mongoose.connection.readyState !== 0) {
          await mongoose.connection.close();
        }
        process.exit(0);
      } catch (err) {
        console.error("Shutdown error:", "server failure");
        process.exit(1);
      }
    });

    // Force exit after 15s if connections hang
    setTimeout(() => process.exit(1), 15000).unref();
  };

  process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
  process.on("SIGINT", () => gracefulShutdown("SIGINT"));
  process.on("unhandledRejection", (reason) => {
    console.error("Unhandled Rejection:", "server failure");
  });
  process.on("uncaughtException", (err) => {
    console.error("Uncaught Exception:", "server failure");
    gracefulShutdown("uncaughtException");
  });
}

export default app;
