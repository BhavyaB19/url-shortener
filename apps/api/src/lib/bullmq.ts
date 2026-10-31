import { Redis } from 'ioredis';

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

// Connection for Queue instances (producers)
// Offline queue disabled so add() fails fast when Redis is down instead of piling up in memory
export const createQueueConnection = () =>
    new Redis(redisUrl, {
        maxRetriesPerRequest: null,
        enableOfflineQueue: false,
        connectTimeout: 5000,
    })

// Connection for Worker instances (consumers), one per worker
// Offline queue enabled so the worker waits out Redis restarts and resumes processing
export const createWorkerConnection = () =>
    new Redis(redisUrl, {
        maxRetriesPerRequest: null, // Required by BullMQ workers
        enableOfflineQueue: true,
        connectTimeout: 5000,
    })
