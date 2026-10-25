export class AppError extends Error {
  public statusCode: number;
  public code: string;
  public isOperational: boolean;

  constructor(
    message: string,
    statusCode: number = 500,
    code: string = "INTERNAL_SERVER_ERROR",
    isOperational: boolean = true
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = "Resource not found", code: string = "NOT_FOUND") {
    super(message, 404, code, true);
  }
}

export class BadRequestError extends AppError {
  constructor(message: string = "Bad request", code: string = "BAD_REQUEST") {
    super(message, 400, code, true);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = "Unauthorized", code: string = "UNAUTHORIZED") {
    super(message, 401, code, true);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = "Forbidden", code: string = "FORBIDDEN") {
    super(message, 403, code, true);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = "Conflict occurred", code: string = "CONFLICT") {
    super(message, 409, code, true);
  }
}

export class GoneError extends AppError {
  constructor(message: string = "Resource has expired", code: string = "GONE") {
    super(message, 410, code, true);
  }
}

export class TooManyRequestsError extends AppError {
  public retryAfter: number;
  constructor(message: string = "Too many requests", code: string = "TOO_MANY_REQUESTS", retryAfter: number = 60) {
    super(message, 429, code, true);
    this.retryAfter = retryAfter;
  }
}

// Factory helpers
export const notFoundError = (message: string = "Resource not found") => new NotFoundError(message);
export const validationError = (message: string = "Validation failed") => new BadRequestError(message, "VALIDATION_ERROR");
export const badRequestError = (message: string = "Bad request") => new BadRequestError(message);
export const conflictError = (message: string = "Conflict occurred") => new ConflictError(message);
export const unauthorizedError = (message: string = "Unauthorized") => new UnauthorizedError(message);
export const forbiddenError = (message: string = "Forbidden") => new ForbiddenError(message);
export const goneError = (message: string = "Resource has expired") => new GoneError(message);
export const tooManyRequestsError = (message: string = "Too many requests") => new TooManyRequestsError(message);
export const serverError = (message: string = "Internal server error") => new AppError(message, 500, "SERVER_ERROR", false);
