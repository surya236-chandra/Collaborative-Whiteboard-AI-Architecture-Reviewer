import { containsUnsafeMongoKeys } from "@archboard/shared";
import { AppError } from "./errorHandler.js";

export function mongoSanitizeMiddleware(req, _res, next) {
  if (
    containsUnsafeMongoKeys(req.body) ||
    containsUnsafeMongoKeys(req.query) ||
    containsUnsafeMongoKeys(req.params)
  ) {
    return next(
      new AppError(400, "VALIDATION_ERROR", "Request contains disallowed operator characters")
    );
  }
  return next();
}

export function validateBody(schema) {
  return (req, _res, next) => {
    if (containsUnsafeMongoKeys(req.body)) {
      return next(
        new AppError(400, "VALIDATION_ERROR", "Request body contains disallowed operator keys")
      );
    }
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        path: i.path.join("."),
        message: i.message
      }));
      return next(new AppError(400, "VALIDATION_ERROR", "Invalid request payload", details));
    }
    req.body = result.data;
    return next();
  };
}
