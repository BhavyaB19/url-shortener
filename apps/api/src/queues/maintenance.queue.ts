import { Queue } from "bullmq"
import { createQueueConnection } from "../lib/bullmq.js"

export const MAINTENANCE_QUEUE_NAME = 'maintenance'
export const CLEANUP_EXPIRED_JOB = 'cleanup-expired'

// Separate from the click queue so the click worker never receives cleanup jobs
export const maintenanceQueue = new Queue(MAINTENANCE_QUEUE_NAME, { connection: createQueueConnection() })

// Idempotent: upserting on every worker start keeps a single schedule, never duplicates
export const scheduleCleanupJob = () =>
    maintenanceQueue.upsertJobScheduler(
        CLEANUP_EXPIRED_JOB,
        { every: 15 * 60 * 1000 },
        { name: CLEANUP_EXPIRED_JOB, opts: { removeOnComplete: true, removeOnFail: { count: 100 } } },
    )
