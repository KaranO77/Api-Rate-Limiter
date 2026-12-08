import { RateLimitBucket } from "../models/RateLimitBucket.js";

async function incrementBucket(key, windowStart, expiresAt) {
  try {
    return await RateLimitBucket.findOneAndUpdate(
      { key, windowStart },
      {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt }
      },
      { new: true, upsert: true }
    );
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }

    const bucket = await RateLimitBucket.findOneAndUpdate(
      { key, windowStart },
      { $inc: { count: 1 } },
      { new: true }
    );
    if (!bucket) {
      throw error;
    }
    return bucket;
  }
}

export function createRateLimiter({ maxRequests, windowMs }) {
  return async function rateLimiter(req, res, next) {
    try {
      const now = Date.now();
      const windowStart = Math.floor(now / windowMs) * windowMs;
      const expiresAt = new Date(windowStart + windowMs * 2);
      const clientKey = req.ip || req.socket.remoteAddress || "unknown";
      const bucket = await incrementBucket(clientKey, windowStart, expiresAt);
      const remaining = Math.max(0, maxRequests - bucket.count);
      const resetSeconds = Math.max(
        0,
        Math.ceil((windowStart + windowMs - now) / 1000)
      );

      res.set({
        "RateLimit-Limit": String(maxRequests),
        "RateLimit-Remaining": String(remaining),
        "RateLimit-Reset": String(resetSeconds),
        "RateLimit-Policy": `${maxRequests};w=${Math.ceil(windowMs / 1000)}`
      });

      if (bucket.count > maxRequests) {
        res.set("Retry-After", String(resetSeconds));
        return res.status(429).json({
          error: "rate_limit_exceeded",
          message: "Too many requests. Please try again after the window resets.",
          limit: maxRequests,
          windowSeconds: Math.ceil(windowMs / 1000),
          retryAfterSeconds: resetSeconds
        });
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
}
