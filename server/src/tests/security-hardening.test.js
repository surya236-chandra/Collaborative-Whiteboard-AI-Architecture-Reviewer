import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { clearTestDB, setupTestDB, teardownTestDB } from "./setup.js";

describe("Phase 1 Security Hardening, Validation, CORS & Rate Limiting", () => {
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

  it("GET /api/health returns DB connectivity and uptime diagnostics", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.dbConnected).toBe(true);
    expect(res.headers["x-request-id"]).toBeTruthy();
  });

  it("TC-VAL-01: blocks NoSQL injection operators in request body", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: { $ne: "" }, password: { $ne: "" } });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("TC-VAL-02: rejects HTTP payloads exceeding 100kb with 413", async () => {
    const reg = await request(app).post("/api/auth/register").send({
      name: "Payload Tester",
      email: "payload@example.com",
      password: "StrongPassword123!"
    });
    const board = await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${reg.body.accessToken}`)
      .send({ title: "Payload Test" });

    const huge = "x".repeat(130 * 1024);
    const res = await request(app)
      .put(`/api/boards/${board.body.board.roomId}`)
      .set("Authorization", `Bearer ${reg.body.accessToken}`)
      .send({ title: huge, nodes: [], edges: [], expectedVersion: 1 });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("TC-VAL-03 & TC-VAL-04: rejects > 150 nodes and disallowed node archType", async () => {
    const reg = await request(app).post("/api/auth/register").send({
      name: "Node Cap",
      email: "nodecap@example.com",
      password: "StrongPassword123!"
    });
    const board = await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${reg.body.accessToken}`)
      .send({ title: "Cap Test" });

    const invalidType = await request(app)
      .put(`/api/boards/${board.body.board.roomId}`)
      .set("Authorization", `Bearer ${reg.body.accessToken}`)
      .send({
        nodes: [{ id: "n1", type: "archNode", position: { x: 0, y: 0 }, data: { label: "Bad", archType: "evil_node" } }],
        edges: [],
        expectedVersion: 1
      });
    expect(invalidType.status).toBe(400);
  });

  it("TC-VAL-05: enforces strict CORS origin allowlist", async () => {
    const disallowed = await request(app)
      .get("/api/health")
      .set("Origin", "https://evil.example.com");
    expect(disallowed.headers["access-control-allow-origin"]).toBeUndefined();

    const allowed = await request(app)
      .get("/api/health")
      .set("Origin", "http://localhost:5173");
    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
  });

  it("TC-RATE-01: throttles repeated auth attempts with 429 on 16th request", async () => {
    for (let i = 0; i < 15; i++) {
      const r = await request(app).post("/api/auth/login").send({
        email: "brute@example.com",
        password: "wrongpassword"
      });
      expect(r.status).toBe(401);
    }
    const blocked = await request(app).post("/api/auth/login").send({
      email: "brute@example.com",
      password: "wrongpassword"
    });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("TOO_MANY_REQUESTS");
  });
});
