import { isProduction } from "../lib/env.js";
import { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import jwt from "jsonwebtoken";
import { logger } from "../lib/logger.js";
import { AppError, NotFoundError, TooManyRequestsError } from "../utils/errors.js";

/**
 * 404 handler for routes that do not match any defined route.
 */
export const notFoundHandler = (
  req: Request,
  _res: Response,
  next: NextFunction
) => {
  next(new NotFoundError(`Cannot ${req.method} ${req.originalUrl}`));
};

/**
 * Centralized global error handler middleware.
 */
export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  // 1. Zod validation errors
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: "Validation failed",
      code: "VALIDATION_ERROR",
      details: err.issues.map((issue) => ({
        field: issue.path.length > 0 ? issue.path.join(".") : "request",
        message: issue.message,
      })),
    });
  }

  // 2. JWT errors (unhandled by auth middleware, e.g. from refresh controller)
  if (err instanceof jwt.TokenExpiredError) {
    return res.status(401).json({
      success: false,
      error: "Token has expired",
      code: "UNAUTHORIZED",
    });
  }

  if (err instanceof jwt.JsonWebTokenError) {
    return res.status(401).json({
      success: false,
      error: "Invalid token",
      code: "UNAUTHORIZED",
    });
  }

  // 3. Custom AppErrors (operational errors)
  if (err instanceof AppError) {
    if (err instanceof TooManyRequestsError) {
      res.setHeader("Retry-After", String(err.retryAfter));
    }
    if (!err.isOperational) {
      logger.error(err, `Non-operational error: ${err.message}`);
    }

    return res.status(err.statusCode).json({
      success: false,
      error: err.message,
      code: err.code,
    });
  }

  // 4. Unhandled bugs / system exceptions
  logger.error(err, "Unhandled error occurred");

  const message =
    isProduction
      ? "Internal Server Error"
      : err instanceof Error
      ? err.message
      : "Internal Server Error";

  return res.status(500).json({
    success: false,
    error: message,
    code: "INTERNAL_SERVER_ERROR",
  });
};
