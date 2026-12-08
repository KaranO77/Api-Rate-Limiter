import { Router } from "express";
import { config } from "../config.js";
import { createRateLimiter } from "../middleware/rateLimiter.js";

const router = Router();

router.use(
  createRateLimiter({
    maxRequests: config.rateLimitMaxRequests,
    windowMs: config.rateLimitWindowMs
  })
);

router.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    storage: "mongodb",
    rateLimit: {
      maxRequests: config.rateLimitMaxRequests,
      windowMs: config.rateLimitWindowMs,
      windowSeconds: Math.ceil(config.rateLimitWindowMs / 1000)
    }
  });
});

router.post("/demo", (_req, res) => {
  res.json({
    success: true,
    message: "Your request made it through the rate limiter.",
    timestamp: new Date().toISOString()
  });
});

export default router;
