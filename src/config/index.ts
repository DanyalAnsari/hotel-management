import { z } from "zod";
import dotenv from "dotenv";

dotenv.config();

const envSchema = z.object({
  // App (keeping your existing vars)
  PORT: z.coerce.number().default(5000),
  NODE_ENV: z.string().default("development"),
  FRONTEND_URL: z.string().url(),
  APP_URL: z.string().url().optional(), // Falls back to FRONTEND_URL if not set

  // CORS
  CORS_ORIGIN: z.string().optional(), // Comma-separated list of allowed origins

  // MongoDB (keeping your existing vars)
  MONGO_DB_URI: z.string(),
  MONGO_DB_NAME: z.string(),

  // JWT - Separate secrets for access and refresh tokens
  JWT_SECRET: z.string(), // Keep for backward compat if needed
  JWT_ACCESS_SECRET: z.string(),
  JWT_REFRESH_SECRET: z.string(),
  ACCESS_TOKEN_EXPIRY: z.coerce.number().default(15 * 60), // 15 minutes in seconds
  REFRESH_TOKEN_EXPIRY: z.coerce.number().default(7 * 24 * 60 * 60), // 7 days in seconds

  // Cookies
  COOKIE_SECURE: z
    .string()
    .transform((val) => val.toLowerCase() === "true")
    .default(false),
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  REFRESH_COOKIE_NAME: z.string().default("refreshToken"),

  // Bcrypt
  BCRYPT_SALT_ROUNDS: z.coerce.number().default(12),

  // Email (Gmail SMTP)
  SMTP_HOST: z.string().default("smtp.gmail.com"),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().email(),
  SMTP_PASS: z.string(),
  EMAIL_FROM: z.string(),

  // Token TTL (milliseconds)
  EMAIL_VERIFICATION_TTL_MS: z.coerce.number().default(24 * 60 * 60 * 1000), // 24 hours
  PASSWORD_RESET_TTL_MS: z.coerce.number().default(60 * 60 * 1000), // 1 hour

  // Rate limiting
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(15 * 60 * 1000), // 15 minutes
  RATE_LIMIT_MAX_ATTEMPTS: z.coerce.number().default(5),

  // Avatar storage
  AVATAR_UPLOAD_DIR: z.string().default("uploads/avatars"),
  AVATAR_MAX_SIZE_BYTES: z.coerce.number().default(5 * 1024 * 1024), // 5MB

  // Your existing vars
  STRIPE_SECRET_KEY: z.string().optional(),
  DELIVERY_FEE: z.coerce.number().default(0),
});

const env = envSchema.parse(process.env);

// Compute derived values
const REFRESH_COOKIE_MAXAGE_MS = env.REFRESH_TOKEN_EXPIRY * 1000;
const COOKIE_SECURE_COMPUTED = env.NODE_ENV === "production" ? true : env.COOKIE_SECURE;
const APP_URL_COMPUTED = env.APP_URL ?? env.FRONTEND_URL;

// Parse CORS_ORIGIN into array (comma-separated or fallback to common dev URLs)
const CORS_ORIGIN_COMPUTED = env.CORS_ORIGIN
  ? env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
  : ["http://localhost:5173", "http://localhost:3000", "http://localhost:4000"];

export const {
  // App
  PORT,
  NODE_ENV,
  FRONTEND_URL,

  // MongoDB
  MONGO_DB_URI,
  MONGO_DB_NAME,

  // JWT
  JWT_SECRET,
  JWT_ACCESS_SECRET,
  JWT_REFRESH_SECRET,
  ACCESS_TOKEN_EXPIRY,
  REFRESH_TOKEN_EXPIRY,

  // Cookies (raw values)
  COOKIE_SAME_SITE,
  REFRESH_COOKIE_NAME,

  // Bcrypt
  BCRYPT_SALT_ROUNDS,

  // Email
  SMTP_HOST,
  SMTP_PORT,
  SMTP_USER,
  SMTP_PASS,
  EMAIL_FROM,

  // Token TTL
  EMAIL_VERIFICATION_TTL_MS,
  PASSWORD_RESET_TTL_MS,

  // Rate limiting
  RATE_LIMIT_WINDOW_MS,
  RATE_LIMIT_MAX_ATTEMPTS,

  // Avatar
  AVATAR_UPLOAD_DIR,
  AVATAR_MAX_SIZE_BYTES,

  // Your existing
  STRIPE_SECRET_KEY,
  DELIVERY_FEE,
} = env;

// Export computed/derived values
export const APP_URL = APP_URL_COMPUTED;
export const COOKIE_SECURE = COOKIE_SECURE_COMPUTED;
export const CORS_ORIGIN = CORS_ORIGIN_COMPUTED;
export { REFRESH_COOKIE_MAXAGE_MS };

// Type export for the full env object
export type Env = z.infer<typeof envSchema>;
