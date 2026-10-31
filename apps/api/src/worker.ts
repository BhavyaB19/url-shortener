import 'dotenv/config'
import { Worker } from "bullmq";
import { processClickJob } from "./jobs/recordClick.job.js";
import { processCleanupJob } from "./jobs/cleanupExpired.job.js";
import { createWorkerConnection } from "./lib/bullmq.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { redis } from "./lib/redis.js";
import { CLICK_QUEUE_NAME, type ClickJobData } from "./queues/click.queue.js";
import { MAINTENANCE_QUEUE_NAME, maintenanceQueue, scheduleCleanupJob } from "./queues/maintenance.queue.js";


// Click recording worker
const clickWorker = new Worker<ClickJobData>(CLICK_QUEUE_NAME, processClickJob, {
    connection: createWorkerConnection(),
    concurrency: 5
})

clickWorker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, attemptsMade: job?.attemptsMade, err }, 'Click job failed')
})

// Expired URL cleanup worker (repeatable, every 15 min)
const maintenanceWorker = new Worker(MAINTENANCE_QUEUE_NAME, processCleanupJob, {
    connection: createWorkerConnection(),
    concurrency: 1
})

maintenanceWorker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err }, 'Cleanup job failed')
})

scheduleCleanupJob()
    .then(() => logger.info('Worker started, cleanup scheduled every 15 min'))
    .catch((err) => logger.error({ err }, 'Failed to schedule cleanup job'))

// Graceful shutdown
const shutdown = async (signal: string) => {
    logger.info(`${signal} received, closing worker`)
    await Promise.allSettled([clickWorker.close(), maintenanceWorker.close()])
    await Promise.allSettled([maintenanceQueue.close(), prisma.$disconnect(), redis.quit()])
    process.exit(0)
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
