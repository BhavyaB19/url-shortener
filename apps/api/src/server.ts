import 'dotenv/config'
import { createApp } from "./app.js";
import { logger } from "./lib/logger.js";
import { prisma } from "./lib/prisma.js";
import { redis } from "./lib/redis.js";

const app = createApp();
const PORT = process.env.PORT || 3001;

const server = app.listen(PORT, () => {
    logger.info(`Server running on port ${PORT}`);
});

const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully`);
    server.close(async () => {
        logger.info('Closed out remaining connections');
        await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
        logger.info('Database and Redis connections closed');
        process.exit(0);
    });
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"))
    
