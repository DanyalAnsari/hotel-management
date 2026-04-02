import swaggerJsdoc from "swagger-jsdoc";
import { PORT, APP_URL } from "@/config";

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Shine Banquet API",
      version: "1.0.0",
      description: "API documentation for the Shine Banquet Hotel backend",
      contact: {
        name: "API Support",
        email: "support@shinebanquet.com",
      },
    },
    servers: [
      {
        url: APP_URL || `http://localhost:${PORT}`,
        description: "Development Server",
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
    },
    security: [
      {
        bearerAuth: [],
      },
    ],
  },
  apis: ["./src/routes/*.ts", "./src/models/*.ts"], // Path to the API docs
};

const swaggerSpec = swaggerJsdoc(options);

export default swaggerSpec;
