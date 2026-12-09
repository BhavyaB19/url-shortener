import { env } from "./lib/env.js";
import cors from "cors";
import express from "express";
import helmet from "helmet";
const helmetMiddleware =
  (helmet as unknown as { default?: typeof helmet }).default ?? helmet;
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";
import { pinoHttp } from "pino-http";
import { logger } from "./lib/logger.js";
import { openApiSpec } from "./docs/openapi.js";
import urlRoutes from "./routes/url.routes.js";
import redirectRoutes from "./routes/redirect.routes.js";
import healthRoutes from "./routes/health.routes.js";
import authRoutes from "./routes/auth.routes.js";
import analyticsRoutes from "./routes/analytics.routes.js";
import { errorHandler, notFoundHandler } from "./middlewares/error.middleware.js";

export const createApp = () => {
  const app = express();

  // Number of reverse proxies in front of the API (0 when exposed directly).
  // Only trust X-Forwarded-For when a proxy sets it, otherwise clients could spoof their IP and dodge rate limits.
  app.set("trust proxy", env.TRUST_PROXY);

  app.use(helmetMiddleware());
  app.use(cors({ 
    origin: env.CORS_ORIGIN,
    credentials: true,
    exposedHeaders: ["X-RateLimit-Limit", "X-RateLimit-Remaining", "X-RateLimit-Reset", "Retry-After"]
  }));
  app.use(pinoHttp({ logger }));
  app.use(express.json({ limit: "1mb" }));
  app.use(cookieParser(env.COOKIE_SECRET));

  // Docs
  app.get("/api/openapi.json", (_req, res) => {
    res.json(openApiSpec);
  });
  app.use(
    "/api/docs",
    (_req: express.Request, res: express.Response, next: express.NextFunction) => {
      res.removeHeader("Content-Security-Policy");
      next();
    },
    swaggerUi.serve,
    swaggerUi.setup(openApiSpec)
  );

  // Routes
  app.use("/api/health", healthRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/urls", urlRoutes);
  app.use("/api/urls", analyticsRoutes);
  app.use("/", redirectRoutes);

  // 404 Handler for undefined routes
  app.use(notFoundHandler);

  // Global Error Handler
  app.use(errorHandler);

  return app;
};