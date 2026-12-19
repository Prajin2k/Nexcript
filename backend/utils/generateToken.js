import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

const generateToken = (payloadOrId) => {
  const payload =
    typeof payloadOrId === "object" && payloadOrId !== null
      ? payloadOrId
      : { id: payloadOrId };

  return jwt.sign(payload, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: "7d",
    jwtid: randomUUID(),
  });
};

export default generateToken;
