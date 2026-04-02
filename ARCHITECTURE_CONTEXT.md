# Project Architecture & Coding Standards

This document serves as a core template and instruction guide for understanding the project's architecture, folder structure, error handling, and coding style. It is designed to provide context for AI agents working on this codebase.

## 1. Tech Stack Overview
- **Runtime**: Node.js
- **Framework**: Express.js with TypeScript
- **Database**: MongoDB with Mongoose ODM
- **Validation**: Zod (for request validation & business logic)
- **Documentation**: Swagger/OpenAPI 3.0
- **Security**: Helmet, CORS, Rate Limiting, JWT-based Auth

---

## 2. Folder Structure
The project follows a modular and layer-based architecture:

```text
src/
├── config/             # Environment variables and service configurations
├── controllers/        # Express route handlers (Request/Response logic)
├── database/           # Database connection and initialization
├── middlewares/        # Express middlewares (Auth, Error Handling, etc.)
├── models/             # Mongoose schemas, interfaces, and models
├── routes/             # API route definitions
├── services/           # Business logic and database interactions
├── types/              # Global TypeScript types and interfaces
└── shared/             # Shared utilities, constants, and errors
    ├── errors/         # Custom AppError class and error factory
    ├── utils/          # Formatting and helper utilities
    └── validations/    # Zod schemas for request validation
```

---

## 3. Error Handling Strategy
The project uses a centralized error handling mechanism.

### Key Components:
- **`AppError`**: A custom error class extending `Error`. It includes `statusCode`, `code`, and `isOperational`.
- **`Errors` Factory**: A collection of static methods in `src/shared/errors/AppError.ts` to create standard errors (e.g., `Errors.notFound()`, `Errors.badRequest()`).
- **`globalErrorHandler`**: Middleware that intercepts all errors, transforms them into a standard format, and logs them.
- **`notFoundHandler`**: Middleware to catch 404 routes.

### Writing Controllers/Services:
Always use `try-catch` in controllers and pass the error to `next(err)`. Do not handle response formatting manually for errors.

---

## 4. Coding Style & Standards

### Naming Conventions:
- **Files**: Use `kebab-case` (e.g., `booking.service.ts`, `user-auth.controller.ts`).
- **Classes**: Use `PascalCase`.
- **Variables/Functions**: Use `camelCase`.
- **Interfaces**: Prefix with `I` (e.g., `IBooking`).
- **Constants/Enums**: Use `UPPER_CASE`.

### Service Layer Pattern:
- **Controllers** should only handle Request/Response and delegate all logic to **Services**.
- **Services** should return raw data or throw `AppError`. They should not interact with Express `res` or `req` objects directly.

---

## 5. Mongoose Patterns
Follow these rules when creating new models:
1. **Define Interface**: Define the raw MongoDB structure with an `I` prefix.
2. **Define Schema**: Use `new Schema<IInterface>(...)` with `timestamps: true`.
3. **Export Model**: Export the model using `model<IInterface>('ModelName', schema)`.
4. **Hydrated Documents**: Use `HydratedDocument<IInterface>` for query results.

---

## 6. Request Validation
- All request validation must be done using **Zod** schemas in `src/shared/validations/schemas`.
- Use the standard `validateRequest` middleware (if applicable) or manual validation inside controllers to ensure type safety.

---

## 7. Response Format
All successful API responses follow this structure:
```json
{
  "success": true,
  "message": "Success message",
  "data": { ... }
}
```
Use `ResponseFormatter.success(res, message, data)` for consistency.
