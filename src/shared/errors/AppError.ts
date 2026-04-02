export interface ErrorDetails {
  field?: string;
  errors?: Array<{ path: string; message: string }>;
  [key: string]: unknown;
}

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ErrorDetails;
  public readonly errors?: any[];
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode: number = 500,
    code: string = "INTERNAL_ERROR",
    details?: ErrorDetails
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    this.code = code;
    this.details = details;
    this.errors = details?.errors;

    Error.captureStackTrace(this, this.constructor);
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const Errors = {
  // 400 Bad Request
  badRequest: (message: string = "Bad request", details?: ErrorDetails) =>
    new AppError(message, 400, "BAD_REQUEST", details),

  validationFailed: (errors: Array<{ path: string; message: string }>) =>
    new AppError("Validation failed", 400, "VALIDATION_FAILED", { errors }),

  // 401 Unauthorized
  unauthorized: (message: string = "Authentication required") =>
    new AppError(message, 401, "UNAUTHORIZED"),

  invalidCredentials: () => new AppError("Invalid email or password", 401, "INVALID_CREDENTIALS"),

  tokenExpired: () => new AppError("Token has expired", 401, "TOKEN_EXPIRED"),

  tokenInvalid: () => new AppError("Invalid token", 401, "TOKEN_INVALID"),

  // 403 Forbidden
  forbidden: (message: string = "Access denied") => new AppError(message, 403, "FORBIDDEN"),

  emailNotVerified: () =>
    new AppError("Please verify your email address before logging in", 403, "EMAIL_NOT_VERIFIED"),

  accountInactive: () => new AppError("Your account has been deactivated", 403, "ACCOUNT_INACTIVE"),

  // 404 Not Found
  notFound: (message: string = "Resource not found") => new AppError(message, 404, "NOT_FOUND"),

  // 409 Conflict
  conflict: (message: string) => new AppError(message, 409, "CONFLICT"),

  emailAlreadyExists: () =>
    new AppError("An account with this email already exists", 409, "EMAIL_ALREADY_EXISTS"),

  // 429 Too Many Requests
  tooManyRequests: (message: string = "Too many requests, please try again later") =>
    new AppError(message, 429, "TOO_MANY_REQUESTS"),

  // 500 Internal Server Error
  internal: (message: string = "An unexpected error occurred") =>
    new AppError(message, 500, "INTERNAL_ERROR"),
} as const;
