export function buildOpenApiSpec(serverUrl = "https://archboard-api-production.up.railway.app") {
  return {
    openapi: "3.1.0",
    info: {
      title: "ArchBoard AI REST & Real-Time Architecture API",
      version: "1.2.0",
      description:
        "Production REST API powering ArchBoard AI — Real-Time Collaborative System Design Whiteboard, Redis-backed Email OTP & Quota Governance, Grounded Gemini 3.5 AI Architecture Reviewer, and SRE Observability."
    },
    servers: [{ url: serverUrl, description: "Active API Server" }],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT"
        }
      },
      schemas: {
        ErrorResponse: {
          type: "object",
          properties: {
            error: {
              type: "object",
              properties: {
                code: { type: "string", example: "VALIDATION_ERROR" },
                message: { type: "string" },
                details: { type: "array", items: { type: "object" } },
                requestId: { type: "string", example: "req_abc123" }
              }
            }
          }
        }
      }
    },
    tags: [
      { name: "Health & SRE", description: "Liveness, readiness, and Prometheus metrics" },
      { name: "Auth & Email OTP", description: "JWT + rotating refresh cookies + Redis 6-digit OTP" },
      { name: "Boards & RBAC", description: "CRUD, optimistic concurrency (v), sharing, forking, snapshots" },
      { name: "AI Reviewer", description: "Grounded Gemini 3.5 reviews, SHA-256 cache, Text-to-Architecture" },
      { name: "Admin Governance", description: "Per-user quotas, account controls, SRE telemetry, Audit Trail" }
    ],
    paths: {
      "/api/health": {
        get: {
          tags: ["Health & SRE"],
          summary: "Full system health probe (MongoDB Atlas, Redis, Email Relay, Gemini AI)",
          responses: { 200: { description: "Healthy status payload" } }
        }
      },
      "/api/health/live": {
        get: {
          tags: ["Health & SRE"],
          summary: "Kubernetes-style liveness probe",
          responses: { 200: { description: "Process is alive" } }
        }
      },
      "/api/health/ready": {
        get: {
          tags: ["Health & SRE"],
          summary: "Kubernetes-style readiness probe (returns 503 if DB disconnected)",
          responses: {
            200: { description: "Ready to serve traffic" },
            503: { description: "Database unavailable" }
          }
        }
      },
      "/api/metrics": {
        get: {
          tags: ["Health & SRE"],
          security: [{ BearerAuth: [] }],
          summary: "Prometheus text-format SRE metrics (Admin only)",
          responses: { 200: { description: "Prometheus exposition format metrics" } }
        }
      },
      "/api/auth/register": {
        post: {
          tags: ["Auth & Email OTP"],
          summary: "Register account and send 6-digit Redis TTL verification OTP",
          responses: { 201: { description: "Account created with accessToken & HttpOnly refresh cookie" } }
        }
      },
      "/api/auth/login": {
        post: {
          tags: ["Auth & Email OTP"],
          summary: "Authenticate with email and password",
          responses: { 200: { description: "Authenticated session" } }
        }
      },
      "/api/auth/request-otp": {
        post: {
          tags: ["Auth & Email OTP"],
          summary: "Request passwordless 6-digit Email OTP (10m Redis TTL)",
          responses: { 200: { description: "OTP dispatched via HTTPS email relay or SMTP" } }
        }
      },
      "/api/auth/verify-otp": {
        post: {
          tags: ["Auth & Email OTP"],
          summary: "Verify 6-digit Email OTP and issue session",
          responses: { 200: { description: "Verified session issued" } }
        }
      },
      "/api/auth/verify-email": {
        post: {
          tags: ["Auth & Email OTP"],
          summary: "Verify registered email address using 6-digit Redis OTP",
          responses: { 200: { description: "Email marked verified" } }
        }
      },
      "/api/auth/demo": {
        post: {
          tags: ["Auth & Email OTP"],
          summary: "Provision isolated 24h TTL demo sandbox seeded with 4 templates",
          responses: { 201: { description: "Demo session + 4 seeded architecture boards" } }
        }
      },
      "/api/auth/refresh": {
        post: {
          tags: ["Auth & Email OTP"],
          summary: "Rotate HttpOnly refresh cookie with replay-reuse revocation",
          responses: { 200: { description: "New access token & rotated cookie" } }
        }
      },
      "/api/auth/logout": {
        post: {
          tags: ["Auth & Email OTP"],
          security: [{ BearerAuth: [] }],
          summary: "Revoke refresh session and blacklist access jti in Redis (15m TTL)",
          responses: { 200: { description: "Logged out" } }
        }
      },
      "/api/auth/me": {
        get: {
          tags: ["Auth & Email OTP"],
          security: [{ BearerAuth: [] }],
          summary: "Get authenticated user profile, quotas, and live Redis hourly usage",
          responses: { 200: { description: "Profile + live quota usage" } }
        }
      },
      "/api/auth/profile": {
        patch: {
          tags: ["Auth & Email OTP"],
          security: [{ BearerAuth: [] }],
          summary: "Update display name, headline, bio, avatar color, social links, and preferred theme",
          responses: { 200: { description: "Updated user profile" } }
        }
      },
      "/api/auth/change-password": {
        post: {
          tags: ["Auth & Email OTP"],
          security: [{ BearerAuth: [] }],
          summary: "Change password and invalidate all prior sessions across devices",
          responses: { 200: { description: "Password changed with rotated session" } }
        }
      },
      "/api/auth/logout-all": {
        post: {
          tags: ["Auth & Email OTP"],
          security: [{ BearerAuth: [] }],
          summary: "Sign out of all active HTTP & WebSocket devices via tokenValidAfter + Redis jti revocation",
          responses: { 200: { description: "All sessions invalidated" } }
        }
      },
      "/api/auth/export-data": {
        get: {
          tags: ["Auth & Email OTP"],
          security: [{ BearerAuth: [] }],
          summary: "Download full GDPR/portability JSON archive of user profile and owned blueprints",
          responses: { 200: { description: "JSON account export" } }
        }
      },
      "/api/auth/account": {
        delete: {
          tags: ["Auth & Email OTP"],
          security: [{ BearerAuth: [] }],
          summary: "Permanently self-delete account and cascade-remove owned boards, snapshots, and reviews",
          responses: { 200: { description: "Account deleted" } }
        }
      },
      "/api/boards": {
        get: {
          tags: ["Boards & RBAC"],
          security: [{ BearerAuth: [] }],
          summary: "List boards owned by or shared with current user",
          responses: { 200: { description: "Board summaries" } }
        },
        post: {
          tags: ["Boards & RBAC"],
          security: [{ BearerAuth: [] }],
          summary: "Create a blank or template-seeded board (enforces per-user maxBoards quota)",
          responses: { 201: { description: "Board created" } }
        }
      },
      "/api/boards/{roomId}": {
        get: {
          tags: ["Boards & RBAC"],
          summary: "Fetch board graph by roomId (supports public read-only links)",
          parameters: [{ name: "roomId", in: "path", required: true, schema: { type: "string" } }],
          responses: { 200: { description: "Full board nodes, edges, role, and version" } }
        },
        put: {
          tags: ["Boards & RBAC"],
          security: [{ BearerAuth: [] }],
          summary: "Atomic board save with optimistic concurrency (expectedVersion -> 409 on conflict)",
          parameters: [{ name: "roomId", in: "path", required: true, schema: { type: "string" } }],
          responses: {
            200: { description: "Board updated" },
            409: { description: "Optimistic concurrency version conflict" }
          }
        },
        delete: {
          tags: ["Boards & RBAC"],
          security: [{ BearerAuth: [] }],
          summary: "Cascade delete board, snapshots, and AI reviews (Owner only)",
          parameters: [{ name: "roomId", in: "path", required: true, schema: { type: "string" } }],
          responses: { 200: { description: "Deleted" } }
        }
      },
      "/api/boards/{roomId}/sharing": {
        patch: {
          tags: ["Boards & RBAC"],
          security: [{ BearerAuth: [] }],
          summary: "Update collaborator RBAC roles or public read-only toggle (Owner only)",
          parameters: [{ name: "roomId", in: "path", required: true, schema: { type: "string" } }],
          responses: { 200: { description: "Sharing rules updated" } }
        }
      },
      "/api/boards/{roomId}/fork": {
        post: {
          tags: ["Boards & RBAC"],
          security: [{ BearerAuth: [] }],
          summary: "Clone a shared or public board into the caller's workspace",
          parameters: [{ name: "roomId", in: "path", required: true, schema: { type: "string" } }],
          responses: { 201: { description: "Forked board" } }
        }
      },
      "/api/boards/{roomId}/snapshots": {
        get: {
          tags: ["Boards & RBAC"],
          security: [{ BearerAuth: [] }],
          summary: "List FIFO-capped board version snapshots",
          parameters: [{ name: "roomId", in: "path", required: true, schema: { type: "string" } }],
          responses: { 200: { description: "Snapshot list" } }
        },
        post: {
          tags: ["Boards & RBAC"],
          security: [{ BearerAuth: [] }],
          summary: "Save a point-in-time snapshot (auto-evicts oldest beyond user cap)",
          parameters: [{ name: "roomId", in: "path", required: true, schema: { type: "string" } }],
          responses: { 201: { description: "Snapshot saved" } }
        }
      },
      "/api/ai/review": {
        post: {
          tags: ["AI Reviewer"],
          security: [{ BearerAuth: [] }],
          summary: "Run dual-layer static + Gemini 3.5 grounded review with 2-tier SHA-256 Redis/Mongo cache",
          responses: {
            200: { description: "Grounded review with X-Cache: HIT|MISS header and 1-click patches" },
            429: { description: "Per-user hourly AI review quota reached" }
          }
        }
      },
      "/api/ai/generate": {
        post: {
          tags: ["AI Reviewer"],
          security: [{ BearerAuth: [] }],
          summary: "Generate a validated architecture graph from a natural-language prompt",
          responses: { 200: { description: "Validated nodes, edges, and rationale" } }
        }
      },
      "/api/ai/copilot": {
        post: {
          tags: ["AI Reviewer"],
          security: [{ BearerAuth: [] }],
          summary: "Interactive canvas-aware AI Co-Pilot returning grounded advice + optional 1-click canvas patch",
          responses: { 200: { description: "Co-Pilot response and optional executable canvas patch" } }
        }
      },
      "/api/ai/interview/start": {
        post: {
          tags: ["AI Reviewer"],
          security: [{ BearerAuth: [] }],
          summary: "Start a FAANG-style Mock System Design Interview tailored to the active canvas",
          responses: { 200: { description: "3 targeted interview questions grounded in canvas components" } }
        }
      },
      "/api/ai/interview/grade": {
        post: {
          tags: ["AI Reviewer"],
          security: [{ BearerAuth: [] }],
          summary: "Grade a candidate's system design answer with Hire Signal, rubric gaps, and Staff-level model answer",
          responses: { 200: { description: "Graded rubric scorecard" } }
        }
      },
      "/api/admin/overview": {
        get: {
          tags: ["Admin Governance"],
          security: [{ BearerAuth: [] }],
          summary: "Platform KPIs + live SRE telemetry (latency p50/p95, cache hit ratio, WS rooms, heap)",
          responses: { 200: { description: "Admin overview & SRE metrics" } }
        }
      },
      "/api/admin/users": {
        get: {
          tags: ["Admin Governance"],
          security: [{ BearerAuth: [] }],
          summary: "Search and list users with board counts and live Redis hourly quota usage",
          responses: { 200: { description: "User governance table" } }
        }
      },
      "/api/admin/users/{userId}/quota": {
        patch: {
          tags: ["Admin Governance"],
          security: [{ BearerAuth: [] }],
          summary: "Customize per-user board, snapshot, and hourly AI quotas (audit logged)",
          parameters: [{ name: "userId", in: "path", required: true, schema: { type: "string" } }],
          responses: { 200: { description: "Quota updated" } }
        }
      },
      "/api/admin/users/{userId}/status": {
        patch: {
          tags: ["Admin Governance"],
          security: [{ BearerAuth: [] }],
          summary: "Verify email, change role, or suspend/reactivate user (audit logged)",
          parameters: [{ name: "userId", in: "path", required: true, schema: { type: "string" } }],
          responses: { 200: { description: "Status updated" } }
        }
      },
      "/api/admin/audit-logs": {
        get: {
          tags: ["Admin Governance"],
          security: [{ BearerAuth: [] }],
          summary: "Inspect immutable 30-day TTL security & admin governance audit trail",
          responses: { 200: { description: "Recent audit events" } }
        }
      }
    }
  };
}
