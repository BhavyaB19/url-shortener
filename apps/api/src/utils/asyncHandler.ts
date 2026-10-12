import { Request, Response, NextFunction, RequestHandler } from "express";

/**
 * Wraps an async route handler to forward any rejected promises to the Express error middleware.
 */
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};
