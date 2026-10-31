import { buildUrlCacheKey, cacheDel } from "../lib/cache.js";
import { logger } from "../lib/logger.js";
import { prisma } from "../lib/prisma.js"


export const processCleanupJob = async () => {
    const expiredUrls = await prisma.url.findMany({
        where: {
            expiresAt: { lte: new Date() }
        },
        select: { id: true, shortCode: true },
        take: 500, // Batch limit to prevent long-running transactions
    })
    if(expiredUrls.length === 0) return;

    // Invalidate cache for each expired URL
    await Promise.allSettled(expiredUrls.map(url => cacheDel(buildUrlCacheKey(url.shortCode))))
    
    // Batch delete (clicks cascade via DB foreign key)
    await prisma.url.deleteMany({
        where: { id: { in: expiredUrls.map(url => url.id) } }
    })

    logger.info( { count: expiredUrls.length }, 'Cleaned up expired URLs')
}