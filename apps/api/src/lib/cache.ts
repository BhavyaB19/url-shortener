import { redis } from "./redis.js";
import { logger } from "./logger.js";

const CACHE_TIMEOUT_MS = 250;
const DEFAULT_URL_TTL_SECONDS = 3600;

export interface CachedUrl {
  originalUrl: string;
  expiresAt: string | null;
}

export const buildUrlCacheKey = (shortCode: string) => `url:${shortCode}`;

// Cap the TTL so a cached URL never outlives its own expiration
export const getUrlCacheTtl = (expiresAt: Date | null): number => {
  if (!expiresAt) return DEFAULT_URL_TTL_SECONDS;
  const secondsUntilExpiry = Math.floor((expiresAt.getTime() - Date.now()) / 1000);
  return Math.min(DEFAULT_URL_TTL_SECONDS, Math.max(1, secondsUntilExpiry));
};

// Reject if Redis doesn't answer in time so a slow/dead Redis never blocks a request
const withTimeout = async <T>(promise: Promise<T>): Promise<T> => {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Redis timed out after ${CACHE_TIMEOUT_MS}ms`)), CACHE_TIMEOUT_MS);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

export const cacheGet = async <T>(key: string): Promise<T | null> => {
  try {
    const value = await withTimeout(redis.get(key));
    return value === null ? null : (JSON.parse(value) as T);
  } catch (error) {
    logger.warn({ err: error, key }, "Cache get failed");
    return null;
  }
};

export const cacheSet = async <T>(key: string, value: T, ttlSeconds: number): Promise<void> => {
  try {
    await withTimeout(redis.set(key, JSON.stringify(value), "EX", ttlSeconds));
  } catch (error) {
    logger.warn({ err: error, key }, "Cache set failed");
  }
};

export const cacheDel = async (key: string): Promise<void> => {
  try {
    await withTimeout(redis.del(key));
  } catch (error) {
    logger.warn({ err: error, key }, "Cache delete failed");
  }
};
