import { Request } from "express";

// Extend Express Request with custom properties
export interface AuthenticatedRequest extends Request {
  user?: {
    userId: string;
    role: "customer" | "admin";
  };
}

export enum UserRole {
  ADMIN = "admin",
  STAFF = "staff",
  MANAGER = "manager",
  CUSTOMER = "customer",
}

/**
 * Consistent API response format.
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  metadata?: {
    page?: number;
    limit?: number;
    total?: number;
  };
}

export interface ErrorResponse {
  success: false;
  errors?: any[];
  message: string;
  metadata: {
    code: string;
    statusCode: number;
    stack?: string;
  };
}

// Pagination helpers
export interface PaginationParams {
  page: number;
  limit: number;
  offset: number;
}

export {};
