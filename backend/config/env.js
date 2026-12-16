import dotenv from "dotenv";

dotenv.config();

const REQUIRED_ENV_VARS = ["MONGO_URI", "JWT_SECRET", "GROQ_API_KEY"];

export const validateEnv = () => {
  const missing = REQUIRED_ENV_VARS.filter(
    (key) => !process.env[key] || !String(process.env[key]).trim()
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variable(s): ${missing.join(", ")}`
    );
  }
};

export const env = {
  get PORT() {
    return Number(process.env.PORT) || 5000;
  },
  get MONGO_URI() {
    return process.env.MONGO_URI;
  },
  get JWT_SECRET() {
    return process.env.JWT_SECRET;
  },
  get GROQ_API_KEY() {
    return process.env.GROQ_API_KEY;
  },
  get NODE_ENV() {
    return process.env.NODE_ENV || "development";
  },
  get FRONTEND_URL() {
    return process.env.FRONTEND_URL || "";
  },
  get STORAGE_BACKEND() {
    return (process.env.STORAGE_BACKEND || "gridfs").toLowerCase();
  },
  get OCR_CONCURRENCY() {
    const val = Number.parseInt(process.env.OCR_CONCURRENCY, 10);
    return Number.isInteger(val) && val > 0 ? Math.min(val, 4) : 1;
  },
  get MAX_IMAGE_PIXELS() {
    const val = Number.parseInt(process.env.MAX_IMAGE_PIXELS, 10);
    return Number.isInteger(val) && val > 0 ? val : 12_000_000;
  },
  get TRUST_PROXY() {
    const val = Number.parseInt(process.env.TRUST_PROXY, 10);
    return Number.isInteger(val) && val >= 0 ? val : 1;
  },
};
