import { Redis } from "ioredis";
import { logger } from "./logger.js";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

const createRedisClient = () => {
  const client = new Redis(redisUrl, {
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    retryStrategy(times) {
      return Math.min(times * 100, 3000);
    },
  });

  client.on("connect", () => {
    logger.info("Connected to Redis");
  });

  client.on("error", (err) => {
    logger.error(err, "Redis connection error");
  });

  return client;
};

const globalForRedis = globalThis as unknown as {
  redis: Redis | undefined;
};

export const redis = globalForRedis.redis ?? createRedisClient();

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redis = redis;
}
