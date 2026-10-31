import { redis, withTimeout } from "./redis.js";
import { logger } from "./logger.js";

const DEFAULT_URL_TTL_SECONDS = 3600;

export interface CachedUrl {
  id: string;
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
