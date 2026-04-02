declare global {
  namespace Express {
    interface Request {
      /**
       * Authenticated user payload from access token.
       * Only present after requireAuth middleware has run.
       */
      user?: {
        userId: string;
        role: "customer" | "admin";
      };
    }
  }
}

export {};
