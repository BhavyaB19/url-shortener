import { Queue } from "bullmq"
import { createQueueConnection } from "../lib/bullmq.js"
import { logger } from "../lib/logger.js"
import { withTimeout } from "../lib/redis.js"

export const CLICK_QUEUE_NAME = 'record-click'

export interface ClickJobData {
    urlId: string
    clickedAt: string  //ISO Timestamp
    referrer: string | null
    userAgent: string | null
    ipHash: string | null  // Hashed before enqueueing so raw IPs never reach Redis
}

export const clickQueue = new Queue<ClickJobData>(CLICK_QUEUE_NAME, { connection: createQueueConnection() })

export const enqueueClick = async (data: ClickJobData): Promise<void> => {
    try {
        await withTimeout(clickQueue.add('record-click', data, {
            attempts: 3,
            backoff: {
                type: 'exponential',
                delay: 1000,
            },
            removeOnComplete: true,
            // Failed set acts as the dead-letter queue; capped so it can't grow forever
            removeOnFail: { count: 5000 },
        }))
    } catch (error) {
        logger.warn({ err: error, urlId: data.urlId }, 'Failed to enqueue click job')
    }
}
