import express, { Application } from "express";
import compression from "compression";
import morgan from "morgan";
import favicon from "serve-favicon";
import path from "path";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import cors from "cors";
import mongoose from "mongoose";
import { NODE_ENV, CORS_ORIGIN, RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX_ATTEMPTS } from "@/config";

const mountMiddlewares = (app: Application) => {
  // Middleware for parsing JSON bodies
  app.use(express.json({ limit: "10mb" }));
  app.use(cookieParser());

  // Middleware for parsing URL-encoded bodies
  app.use(express.urlencoded({ extended: true, limit: "10kb" }));

  // Middleware for serving static files
  app.use(express.static("public"));
  app.use(favicon(path.join(process.cwd(), "public", "favicon.ico")));

  // Compression
  app.use(compression());

  // Logging
  if (NODE_ENV === "development") {
    app.use(morgan("dev"));
  } else {
    app.use(morgan("combined"));
  }

  // Disable the `X-Powered-By` header which could give away information about the framework and its version.
  app.disable("x-powered-by");
  app.set("trust proxy", NODE_ENV === "production" ? true : false);
  app.set("trust proxy", 2);

  // Disable mongoose buffering
  mongoose.set("bufferCommands", false);

  // Helmet helps protect against common web exploits
  app.use(helmet());

  // Optional Content Security Policy
  app.use(
    helmet.contentSecurityPolicy({
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
      },
    })
  );

  // CORS with whitelist
  // CORS_ORIGIN is already parsed into an array from config (comma-separated env var)
  const allowedOrigins = CORS_ORIGIN;

  // Use CORS middleware
  app.use(
    cors({
      origin: (origin, callback) => {
        if (NODE_ENV === "development") {
          return callback(null, true);
        }
        // If the origin is in the whitelist, allow it
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }
        callback(new Error("Not allowed by CORS"));
      },
      methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
      allowedHeaders: ["Content-Type", "Authorization"],
      credentials: true,
    })
  );

  // Rate limiting middleware
  app.use(
    rateLimit({
      // Set the time window (from config, default 15 minutes)
      windowMs: RATE_LIMIT_WINDOW_MS,
      // Set the maximum number of requests (from config, default 5)
      max: RATE_LIMIT_MAX_ATTEMPTS,
      // Set the headers to be returned with the rate limit
      standardHeaders: true,
      legacyHeaders: false,
    })
  );

  app.use(
    "/api/auth",
    rateLimit({
      // Set the time window to 15 minutes
      windowMs: 15 * 60 * 1000,
      // Set the maximum number of requests to 100
      max: 100,
    })
  );
};

export default mountMiddlewares;
