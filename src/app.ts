import express, { Application } from "express";

import swaggerUi from "swagger-ui-express";
import swaggerSpec from "@/config/swagger";

import mountMiddlewares from "@/middlewares";
import { globalErrorHandler, notFoundHandler } from "@/middlewares/error.handler";
import routes from "@/routes";

const app: Application = express();

mountMiddlewares(app);

// Routes
app.get("/", (_req, res) => {
  res.json({ message: "Shine Banquet Backend API" });
});

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.use("/api", routes);

app.use(notFoundHandler);
app.use(globalErrorHandler);

export default app;
