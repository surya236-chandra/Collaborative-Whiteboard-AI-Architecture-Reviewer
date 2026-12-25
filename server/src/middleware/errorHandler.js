import { logger } from "../config/logger.js";

export class AppError extends Error {
  constructor(statusCode, code, message, details = []) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function notFoundHandler(req, _res, next) {
  next(new AppError(404, "NOT_FOUND", `Route ${req.method} ${req.originalUrl} not found`));
}

export function errorHandler(err, req, res, _next) {
  if (err?.type === "entity.too.large" || err?.status === 413) {
    return res.status(413).json({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "Request payload exceeds the 100kb limit",
        details: [],
        requestId: req.requestId || "unknown"
      }
    });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        details: err.details || [],
        requestId: req.requestId || "unknown"
      }
    });
  }

  if (err?.type === "entity.parse.failed" || (err instanceof SyntaxError && err?.status === 400)) {
    return res.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "Malformed JSON request body",
        details: [],
        requestId: req.requestId || "unknown"
      }
    });
  }

  if (err?.code === 11000) {
    return res.status(409).json({
      error: {
        code: "DUPLICATE_RESOURCE",
        message: "A record with this unique value already exists",
        details: [],
        requestId: req.requestId || "unknown"
      }
    });
  }

  if (err?.name === "CastError") {
    return res.status(400).json({
      error: {
        code: "INVALID_ID",
        message: "Malformed identifier",
        details: [],
        requestId: req.requestId || "unknown"
      }
    });
  }

  logger.error({ err, requestId: req.requestId }, "Unhandled server error");

  return res.status(500).json({
    error: {
      code: "INTERNAL_SERVER_ERROR",
      message: "An unexpected server error occurred",
      details: [],
      requestId: req.requestId || "unknown"
    }
  });
}
