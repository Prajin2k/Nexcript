import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
export function trace(req, res, next) {
  const supplied = req.get("X-Request-ID");
  const requestId = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(supplied)
    ? supplied
    : randomUUID();
  res.set("X-Request-ID", requestId);
  const start = performance.now();
  res.once("finish", () => {
    if (env.NODE_ENV === "test") return;
    const status = res.statusCode;
    const category =
      res.locals.failure ||
      (status >= 500
        ? "server"
        : status === 429
          ? "rate_limit"
          : status >= 400
            ? "request"
            : undefined);
    console.info(
      JSON.stringify({
        requestId,
        method: req.method,
        route: req.route?.path ? req.baseUrl + req.route.path : "unmatched",
        status,
        durationMs: Math.round(performance.now() - start),
        category,
      }),
    );
  });
  next();
}
