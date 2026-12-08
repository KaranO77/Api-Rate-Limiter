import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

dotenv.config({ path: fileURLToPath(new URL("../../.env", import.meta.url)) });

function positiveNumber(value, fallback, name) {
  const parsed = Number(value ?? fallback);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive number.`);
  }
  return parsed;
}

export const config = {
  port: positiveNumber(process.env.PORT, 5000, "PORT"),
  mongoUri:
    process.env.MONGODB_URI ??
    "mongodb://127.0.0.1:27017/api_rate_limiter",
  rateLimitMaxRequests: positiveNumber(
    process.env.RATE_LIMIT_MAX_REQUESTS,
    10,
    "RATE_LIMIT_MAX_REQUESTS"
  ),
  rateLimitWindowMs: positiveNumber(
    process.env.RATE_LIMIT_WINDOW_MS,
    60_000,
    "RATE_LIMIT_WINDOW_MS"
  )
};
