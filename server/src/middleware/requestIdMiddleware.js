import { nanoid } from "nanoid";

export function requestIdMiddleware(req, res, next) {
  const incoming = req.headers["x-request-id"];
  const requestId =
    typeof incoming === "string" && /^[a-zA-Z0-9_-]{4,64}$/.test(incoming)
      ? incoming
      : `req_${nanoid(12)}`;
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  next();
}
