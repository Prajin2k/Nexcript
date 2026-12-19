import { Revocation, fingerprint } from "../services/session.js";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { env } from "../config/env.js";

export const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Not authorized: missing token.",
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      message: "Not authorized: empty token.",
    });
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (!/^[a-f0-9]{24}$/i.test(decoded?.id)) {
      return res.status(401).json({
        message: "Not authorized: invalid token payload.",
      });
    }

    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      return res.status(401).json({
        message: "Not authorized: user not found.",
      });
    }

    req.sessionKey = fingerprint(token);
    req.sessionExpiry = new Date(decoded.exp * 1000);
    if (
      !Number.isFinite(decoded.exp) ||
      (await Revocation.exists({ _id: req.sessionKey }))
    ) {
      return res
        .status(401)
        .json({ message: "Session expired. Please login again." });
    }
    req.user = user;
    next();
  } catch (error) {
    if (!(error instanceof jwt.JsonWebTokenError)) {
      return res
        .status(503)
        .json({ message: "Session verification unavailable. Please retry." });
    }
    const message =
      error.name === "TokenExpiredError"
        ? "Session expired. Please login again."
        : "Not authorized: invalid token.";

    return res.status(401).json({ message });
  }
};
