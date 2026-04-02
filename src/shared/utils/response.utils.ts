import { Response } from "express";
import { StatusCodes, getReasonPhrase } from "http-status-codes";
import { ApiResponse, ErrorResponse } from "@/types";

export class ResponseFormatter {
  static success<T>(
    res: Response,
    message?: string,
    data?: T,
    statusCode: number = StatusCodes.OK
  ) {
    const response: ApiResponse<T> = {
      success: true,
      ...(message && { message }),
      ...(data && { data }),
    };
    return res.status(statusCode).json(response);
  }

  static error(
    res: Response,
    message: string,
    statusCode: number,
    code: string,
    errors?: any[],
    stack?: string
  ) {
    const response: ErrorResponse = {
      success: false,
      message,
      metadata: {
        code: code || getReasonPhrase(statusCode),
        statusCode,
        ...(stack && process.env.NODE_ENV === "development" && { stack }),
      },
    };

    if (errors && errors.length > 0) {
      response.errors = errors;
    }
    return res.status(statusCode).json(response);
  }

  //TODO Static pagination response formatter

  // static paginated<T>(
  //   res: Response,
  //   data: T[],
  //   limit: number = 10,
  //   message?: string,
  //   pagination: {
  //     total: number;
  //     page: number;
  //     limit: number;
  //     totalPages: number;
  //     hasMore: boolean;
  //   }
  // ) {
  //   const total = data.length;
  //   const page=
  //   const response: ApiResponse = {
  //     success: true,
  //     data,
  //     message,
  //   };
  //   return res.status(StatusCodes.OK).json({
  //     status: "success",
  //     data,
  //     pagination,
  //   });
  // }
}
