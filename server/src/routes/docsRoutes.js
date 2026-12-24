import { Router } from "express";
import { buildOpenApiSpec } from "../config/openapiSpec.js";

export function createDocsRouter() {
  const router = Router();

  router.get("/openapi.json", (req, res) => {
    const proto = req.get("x-forwarded-proto") || req.protocol || "https";
    const host = req.get("x-forwarded-host") || req.get("host") || "localhost:5000";
    const spec = buildOpenApiSpec(`${proto}://${host}`);
    res.status(200).json(spec);
  });

  router.get("/docs", (_req, res) => {
    // Allow Scalar UI script/styles strictly on the documentation endpoint
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com; font-src 'self' https: data:; img-src 'self' data: https:; connect-src 'self' https:;"
    );
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.status(200).send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>ArchBoard AI — Interactive OpenAPI 3.1 Docs</title>
  </head>
  <body>
    <script id="api-reference" data-url="/api/openapi.json"></script>
    <script src="https://cdn.jsdelivr.net/npm/@scalar/api-reference"></script>
  </body>
</html>`);
  });

  return router;
}
