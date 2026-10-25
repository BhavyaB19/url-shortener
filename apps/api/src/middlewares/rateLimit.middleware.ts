import { NextFunction, Request, Response } from "express";
import { redis, withTimeout } from "../lib/redis.js";
import { logger } from "../lib/logger.js";
import { TooManyRequestsError } from "../utils/errors.js";

interface RateLimitConfig {
  /** Redis key prefix, e.g. "rl:auth" */
  prefix: string;
  /** Max requests allowed per window */
  limit: number;
  /** Window length in seconds */
  windowSeconds: number;
  /** What to count requests by; defaults to client IP */
  keyBy?: (req: Request) => string;
}

const byIp = (req: Request) => req.ip ?? "unknown";

/**
 * Fixed-window rate limiter backed by Redis.
 * Fails open: if Redis is down or slow, the request is allowed through.
 */
export const createRateLimiter = ({ prefix, limit, windowSeconds, keyBy = byIp }: RateLimitConfig) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const key = `${prefix}:${keyBy(req)}`;

    let count: number;
    let ttlMs: number;
    try {
      // SET NX creates the key with its expiry in the same step, so a counter can never be left without a TTL (which would block the client forever)
      const results = await withTimeout(
        redis.multi().set(key, 0, "EX", windowSeconds, "NX").incr(key).pttl(key).exec(),
      );
      if (!results) throw new Error("Rate limit transaction aborted");

      count = results[1][1] as number;
      ttlMs = results[2][1] as number;
    } catch (error) {
      logger.warn({ err: error, key }, "Rate limiter unavailable, allowing request");
      return next();
    }

    const retryAfterSeconds = Math.max(1, Math.ceil(ttlMs / 1000));

    res.setHeader("X-RateLimit-Limit", limit);
    res.setHeader("X-RateLimit-Remaining", Math.max(0, limit - count));
    res.setHeader("X-RateLimit-Reset", Math.ceil((Date.now() + ttlMs) / 1000));

    if (count > limit) {
      throw new TooManyRequestsError("Too many requests, please try again later", "TOO_MANY_REQUESTS", retryAfterSeconds);
    }

    next();
  };
};

// Authenticated routes count per user so users behind a shared IP don't throttle each other
export const byUserOrIp = (req: Request) => req.user?.userId ?? byIp(req);
