import { Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import { redis } from "../lib/redis.js";

export const healthCheck = async (_req: Request, res: Response) => {
  const services: { database: "up" | "down"; redis: "up" | "down" } = {
    database: "down",
    redis: "down",
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
    services.database = "up";
  } catch {
    services.database = "down";
  }

  try {
    const pong = await redis.ping();
    services.redis = pong === "PONG" ? "up" : "down";
  } catch {
    services.redis = "down";
  }

  const isHealthy = services.database === "up" && services.redis === "up";

  return res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? "ok" : "error",
    timestamp: new Date().toISOString(),
    services,
  });
};