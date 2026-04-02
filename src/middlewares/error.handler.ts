import { Request, Response, NextFunction, ErrorRequestHandler } from "express";
import { AppError } from "@/shared/errors/AppError";
import { StatusCodes, ReasonPhrases } from "http-status-codes";
import { ResponseFormatter } from "@/shared/utils/response.utils";

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction) => {
  const error = new AppError(
    `Route ${req.originalUrl} not found`,
    StatusCodes.NOT_FOUND,
    ReasonPhrases.NOT_FOUND
  );
  next(error);
};

export const globalErrorHandler: ErrorRequestHandler = (
  err: Error | AppError,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  let statusCode = StatusCodes.INTERNAL_SERVER_ERROR;
  let message = "Internal Server Error";
  let code = "INTERNAL_ERROR";
  let isOperational = false;
  let errors: any[] | undefined;

  if (err instanceof AppError) {
    statusCode = err.statusCode;
    message = err.message;
    code = err.code;
    isOperational = err.isOperational;
    errors = err.errors ?? err.details?.errors;
  }

  if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid token";
    code = "TOKEN_EXPIRED";
    isOperational = true;
  }

  if (err.name === "ZodError") {
    statusCode = 400;
    message = "Validation failed";
    code = "VALIDATION_FAILED";
    isOperational = true;
    // Extract Zod error details
    errors = (err as any).issues?.map((issue: any) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
  }

  if ((err as any).code === 11000) {
    statusCode = 409;
    message = "Duplicate entry";
    code = "DUPLICATE_ENTRY";
    isOperational = true;

    // Extract field name from MongoDB error
    const keyPattern = (err as any).keyPattern;
    if (keyPattern) {
      const field = Object.keys(keyPattern)[0];
      message = `${field} already exists`;
    }
  }

  if (err.name === "ValidationError") {
    statusCode = 400;
    message = "Validation failed";
    code = "MONGOOSE_VALIDATION_FAILED";
    isOperational = true;

    const mongooseErr = err as any;
    errors = Object.values(mongooseErr.errors || {}).map((e: any) => ({
      path: e.path,
      message: e.message,
    }));
  }

  if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid ID format";
    code = "INVALID_ID";
    isOperational = true;
  }

  if (!isOperational) {
    console.error(`[UNEXPECTED] ${err.stack || err}`, {
      path: req.path,
      method: req.method,
      body: req.body,
      query: req.query,
    });
  } else if (statusCode >= 500) {
    console.error(`[ERROR] ${statusCode} ${code} - ${message}`, {
      path: req.path,
      method: req.method,
    });
  } else if (statusCode >= 400) {
    // Client errors - log as warning
    console.warn(`[WARN] ${statusCode} ${code} - ${message}`, {
      path: req.path,
      method: req.method,
    });
  }

  ResponseFormatter.error(res, message, statusCode, code, errors, err.stack);
};
