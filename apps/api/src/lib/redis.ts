import { Redis } from "ioredis";
import { logger } from "./logger.js";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

const createRedisClient = () => {
  // Fail fast when Redis is unavailable so the cache can fail open to Postgres.
  // BullMQ needs maxRetriesPerRequest: null, so it should get its own client later.
  const client = new Redis(redisUrl, {
    connectTimeout: 5000,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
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
