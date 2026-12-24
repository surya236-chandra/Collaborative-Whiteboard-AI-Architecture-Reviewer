import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { STARTER_TEMPLATES } from "@archboard/shared";
import { createApp } from "../app.js";
import { clearTestDB, setupTestDB, teardownTestDB } from "./setup.js";

const ADMIN_EMAIL = "suryachandra2362000@gmail.com";

describe("Admin Role (suryachandra2362000@gmail.com), Email OTP Auth & Per-User Redis Quotas", () => {
  let app;

  beforeAll(async () => {
    await setupTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    app = createApp();
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it("auto-grants Admin role to suryachandra2362000@gmail.com and blocks standard users from /api/admin", async () => {
    const adminReg = await request(app).post("/api/auth/register").send({
      name: "Surya Chandra",
      email: ADMIN_EMAIL,
      password: "AdminStrongPassword123!"
    });
    expect(adminReg.status).toBe(201);
    expect(adminReg.body.user.role).toBe("admin");
    expect(adminReg.body.user.quota.maxBoards).toBe(100);
    expect(adminReg.body.emailVerification.devCode).toMatch(/^\d{6}$/);

    const normalReg = await request(app).post("/api/auth/register").send({
      name: "Regular Dev",
      email: "regular@example.com",
      password: "UserStrongPassword123!"
    });
    expect(normalReg.body.user.role).toBe("user");
    expect(normalReg.body.user.quota.maxBoards).toBe(25);

    // Regular user blocked from admin API
    await request(app)
      .get("/api/admin/overview")
      .set("Authorization", `Bearer ${normalReg.body.accessToken}`)
      .expect(403);

    // Admin accesses overview & users list
    const overview = await request(app)
      .get("/api/admin/overview")
      .set("Authorization", `Bearer ${adminReg.body.accessToken}`);
    expect(overview.status).toBe(200);
    expect(overview.body.overview.totalUsers).toBe(2);
    expect(overview.body.overview.adminEmail).toBe(ADMIN_EMAIL);
  });

  it("verifies email via 6-digit Redis OTP and supports passwordless Email OTP login for admin", async () => {
    const reg = await request(app).post("/api/auth/register").send({
      name: "Email User",
      email: "verifyme@example.com",
      password: "StrongPassword123!"
    });
    const code = reg.body.emailVerification.devCode;
    expect(reg.body.user.isEmailVerified).toBe(false);

    // Wrong code rejected
    await request(app)
      .post("/api/auth/verify-email")
      .send({ email: "verifyme@example.com", code: "000000" })
      .expect(400);

    // Correct code verifies email
    const verified = await request(app)
      .post("/api/auth/verify-email")
      .send({ email: "verifyme@example.com", code });
    expect(verified.status).toBe(200);
    expect(verified.body.user.isEmailVerified).toBe(true);

    // Passwordless Email OTP sign-in for suryachandra2362000@gmail.com auto-provisions verified Admin
    const otpReq = await request(app)
      .post("/api/auth/request-otp")
      .send({ email: ADMIN_EMAIL });
    expect(otpReq.status).toBe(200);
    expect(otpReq.body.devCode).toMatch(/^\d{6}$/);

    const otpLogin = await request(app)
      .post("/api/auth/verify-otp")
      .send({ email: ADMIN_EMAIL, code: otpReq.body.devCode });
    expect(otpLogin.status).toBe(200);
    expect(otpLogin.body.user.role).toBe("admin");
    expect(otpLogin.body.user.isEmailVerified).toBe(true);
  });

  it("enforces Admin-customized per-user quotas (boards & hourly AI reviews in Redis), suspension, and Redis logout revocation", async () => {
    const adminReg = await request(app).post("/api/auth/register").send({
      name: "Surya Admin",
      email: ADMIN_EMAIL,
      password: "AdminStrongPassword123!"
    });
    const userReg = await request(app).post("/api/auth/register").send({
      name: "Quota User",
      email: "quota@example.com",
      password: "UserStrongPassword123!"
    });

    // Admin sets custom quota for user: maxBoards = 1, maxAiReviewsPerHour = 1
    const qRes = await request(app)
      .patch(`/api/admin/users/${userReg.body.user.id}/quota`)
      .set("Authorization", `Bearer ${adminReg.body.accessToken}`)
      .send({ maxBoards: 1, maxAiReviewsPerHour: 1 });
    expect(qRes.status).toBe(200);
    expect(qRes.body.user.quota.maxBoards).toBe(1);
    expect(qRes.body.user.quota.maxAiReviewsPerHour).toBe(1);

    // User creates 1st board (allowed), 2nd board blocked by custom quota
    const b1 = await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${userReg.body.accessToken}`)
      .send({ title: "Allowed Board", templateId: "mern-ecommerce" });
    expect(b1.status).toBe(201);

    const b2 = await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${userReg.body.accessToken}`)
      .send({ title: "Over Quota Board" });
    expect(b2.status).toBe(403);
    expect(b2.body.error.code).toBe("BOARD_LIMIT_REACHED");

    // User runs 1st AI review (allowed), 2nd distinct review blocked by custom hourly Redis quota (1/hr)
    const tpl = STARTER_TEMPLATES["mern-ecommerce"];
    await request(app)
      .post("/api/ai/review")
      .set("Authorization", `Bearer ${userReg.body.accessToken}`)
      .send({ boardId: b1.body.board.id, nodes: tpl.nodes, edges: tpl.edges, focusMode: "general", customPrompt: "run 1" })
      .expect(200);

    await request(app)
      .post("/api/ai/review")
      .set("Authorization", `Bearer ${userReg.body.accessToken}`)
      .send({ boardId: b1.body.board.id, nodes: tpl.nodes, edges: tpl.edges, focusMode: "security", customPrompt: "run 2" })
      .expect(429);

    // Admin suspends user -> user immediately blocked with 403 ACCOUNT_SUSPENDED
    await request(app)
      .patch(`/api/admin/users/${userReg.body.user.id}/status`)
      .set("Authorization", `Bearer ${adminReg.body.accessToken}`)
      .send({ isSuspended: true })
      .expect(200);

    const suspendedCheck = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${userReg.body.accessToken}`);
    expect(suspendedCheck.status).toBe(403);
    expect(suspendedCheck.body.error.code).toBe("ACCOUNT_SUSPENDED");

    // Admin cannot suspend themselves
    await request(app)
      .patch(`/api/admin/users/${adminReg.body.user.id}/status`)
      .set("Authorization", `Bearer ${adminReg.body.accessToken}`)
      .send({ isSuspended: true })
      .expect(400);

    // Redis access-token revocation on logout
    await request(app)
      .post("/api/auth/logout")
      .set("Authorization", `Bearer ${adminReg.body.accessToken}`)
      .expect(200);

    const afterLogout = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${adminReg.body.accessToken}`);
    expect(afterLogout.status).toBe(401);
    expect(afterLogout.body.error.code).toBe("TOKEN_REVOKED");
  });

  it("exposes OpenAPI 3.1 docs, liveness/readiness probes, admin-only Prometheus /api/metrics, and 30-day AuditLog trail", async () => {
    const app = createApp();
    const adminReg = await request(app).post("/api/auth/register").send({
      name: "Surya Admin",
      email: ADMIN_EMAIL,
      password: "AdminStrongPassword123!"
    });
    const userReg = await request(app).post("/api/auth/register").send({
      name: "Audit Target",
      email: "audit-target@example.com",
      password: "UserStrongPassword123!"
    });

    // Public OpenAPI 3.1 JSON & Scalar HTML docs
    const specRes = await request(app).get("/api/openapi.json");
    expect(specRes.status).toBe(200);
    expect(specRes.body.openapi).toBe("3.1.0");
    expect(specRes.body.paths["/api/ai/review"]).toBeTruthy();

    const docsHtml = await request(app).get("/api/docs");
    expect(docsHtml.status).toBe(200);
    expect(docsHtml.text).toContain("/api/openapi.json");

    // Kubernetes-style liveness & readiness probes
    await request(app).get("/api/health/live").expect(200);
    const readyRes = await request(app).get("/api/health/ready").expect(200);
    expect(readyRes.body.status).toBe("ready");

    // Standard users blocked from /api/metrics; Admin receives Prometheus exposition format
    await request(app)
      .get("/api/metrics")
      .set("Authorization", `Bearer ${userReg.body.accessToken}`)
      .expect(403);

    const metricsRes = await request(app)
      .get("/api/metrics")
      .set("Authorization", `Bearer ${adminReg.body.accessToken}`)
      .expect(200);
    expect(metricsRes.text).toContain("archboard_http_requests_total");
    expect(metricsRes.text).toContain("archboard_http_latency_ms");

    // Admin quota change writes an immutable AuditLog event viewable via /api/admin/audit-logs
    await request(app)
      .patch(`/api/admin/users/${userReg.body.user.id}/quota`)
      .set("Authorization", `Bearer ${adminReg.body.accessToken}`)
      .send({ maxBoards: 40 })
      .expect(200);

    const auditRes = await request(app)
      .get("/api/admin/audit-logs")
      .set("Authorization", `Bearer ${adminReg.body.accessToken}`)
      .expect(200);
    expect(auditRes.body.logs.some((l) => l.action === "ADMIN_QUOTA_UPDATED")).toBe(true);

    // Admin overview includes live SRE telemetry
    const ovRes = await request(app)
      .get("/api/admin/overview")
      .set("Authorization", `Bearer ${adminReg.body.accessToken}`)
      .expect(200);
    expect(typeof ovRes.body.overview.sre.latencyP95Ms).toBe("number");
    expect(typeof ovRes.body.overview.sre.heapUsedMb).toBe("number");
  });
});
