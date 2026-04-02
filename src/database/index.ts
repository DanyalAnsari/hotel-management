import mongoose, { Error } from "mongoose";
import { MONGO_DB_URI, MONGO_DB_NAME } from "@/config";

const options = {
  serverSelectionTimeoutMS: 30000,
  socketTimeoutMS: 45000,
  family: 4,
  maxPoolSize: 10,
  minPoolSize: 5,
  appName: MONGO_DB_NAME,
};

const DB = {
  connect: async () => {
    try {
      const conn = await mongoose.connect(`${MONGO_DB_URI}${MONGO_DB_NAME}`, options);

      console.info(`MongoDB Connected: ${conn.connection.host}`);

      // Monitor connection pool events
      conn.connection.on("connecting", () => {
        console.info("Establishing database connection...");
      });

      conn.connection.on("connected", () => {
        console.info("Database connection established");
      });

      conn.connection.on("disconnecting", () => {
        console.warn("Database disconnecting...");
      });

      conn.connection.on("disconnected", () => {
        console.warn("Database disconnected");
      });

      conn.connection.on("error", (err) => {
        console.error("Database connection error:", err);
      });

      conn.connection.on("fullsetup", () => {
        console.info("MongoDB replica set connected");
      });

      return conn;
    } catch (error) {
      console.error("Database connection failed:", error);
      throw error;
    }
  },
  close: async () => {
    try {
      await mongoose.connection.close();
      console.info("Database connection closed successfully");
    } catch (error) {
      console.error("Error closing database connection:", error);
      throw error;
    }
  },
  health: async () => {
    try {
      const status = await mongoose.connection?.db?.admin().ping();
      return {
        status: status?.ok === 1 ? "healthy" : "unhealthy",
        latency: status?.ok === 1 ? status.operationTime : null,
        connectionState: mongoose.connection.readyState,
      };
    } catch (error) {
      console.error("Database health check failed:", error);
      return {
        status: "unhealthy",
        error: (error as Error).message ?? "Database health check failed",
        connectionState: mongoose.connection.readyState,
      };
    }
  },
};

export default DB;
