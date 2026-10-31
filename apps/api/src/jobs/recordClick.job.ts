import { Job } from 'bullmq';
import { UAParser } from 'ua-parser-js';
import { prisma } from '../lib/prisma.js';
import type { ClickJobData } from '../queues/click.queue.js';

export const processClickJob = async (job: Job<ClickJobData>) => {
    const { urlId, clickedAt, referrer, userAgent, ipHash } = job.data
    const result = new UAParser(userAgent ?? undefined).getResult()

    await prisma.click.create({
        data: {
            urlId,
            clickedAt: new Date(clickedAt),
            referrer: referrer || null,
            userAgent: userAgent || null,
            ipHash,
            // UA parser leaves device.type undefined for desktops; no UA at all means unknown
            deviceType: result.device.type ?? (userAgent ? 'desktop' : null),
            browser: result.browser.name ?? null,
            os: result.os.name ?? null,
        }
    })
}
