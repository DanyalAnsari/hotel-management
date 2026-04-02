import { Request } from "express";
import { Types } from "mongoose";

// ═══════════════════════════════════════════════════════════════════════════════
// User Extraction
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Safely extracts user ID from request context.
 * Handles multiple possible locations where user ID might be stored.
 *
 * Priority:
 * 1. req.user?._id (Mongoose ObjectId from auth middleware)
 * 2. req.user?.userId (String from auth middleware)
 * 3. undefined if not found
 *
 * Returns ObjectId or undefined
 */
export function extractUserId(req: Request): Types.ObjectId | undefined {
  const user = (req as any).user;

  if (!user) return undefined;

  // If _id is already an ObjectId (from Mongoose doc)
  if (user._id instanceof Types.ObjectId) {
    return user._id;
  }

  // If userId is a string, convert to ObjectId
  if (user.userId && typeof user.userId === "string") {
    return new Types.ObjectId(user.userId);
  }

  // Try to convert _id if it's a string
  if (user._id && typeof user._id === "string") {
    return new Types.ObjectId(user._id);
  }

  return undefined;
}

/**
 * Same as extractUserId but throws if user is not found.
 * Use when user is required.
 */
export function requireUserId(req: Request): Types.ObjectId {
  const userId = extractUserId(req);
  if (!userId) {
    throw new Error("User context required but not found");
  }
  return userId;
}
