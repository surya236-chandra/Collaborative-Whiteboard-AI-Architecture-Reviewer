import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { clearTestDB, setupTestDB, teardownTestDB } from "./setup.js";

describe("Phase 1 Auth & Session Security (TC-AUTH-01..06)", () => {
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

  it("TC-AUTH-01: registers user, returns accessToken & HttpOnly cookie, hides passwordHash", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Maya Architect",
      email: "Maya@Example.com",
      password: "StrongPassword123!"
    });

    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTypeOf("string");
    expect(res.body.user.email).toBe("maya@example.com");
    expect(res.body.user.passwordHash).toBeUndefined();
    expect(res.body.user.refreshTokenHash).toBeUndefined();

    const cookies = res.headers["set-cookie"] || [];
    expect(cookies.some((c) => c.startsWith("archboard_refresh=") && c.includes("HttpOnly"))).toBe(true);
  });

  it("TC-AUTH-02: rejects weak passwords (< 8 chars)", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Short Pass",
      email: "short@example.com",
      password: "12345"
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("TC-AUTH-03: rejects duplicate email registration case-insensitively", async () => {
    await request(app).post("/api/auth/register").send({
      name: "First",
      email: "dup@example.com",
      password: "StrongPassword123!"
    });
    const dup = await request(app).post("/api/auth/register").send({
      name: "Second",
      email: "DUP@example.com",
      password: "StrongPassword123!"
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe("EMAIL_EXISTS");
  });

  it("TC-AUTH-04: returns identical 401 message for wrong password and unknown email", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Real User",
      email: "real@example.com",
      password: "StrongPassword123!"
    });

    const wrongPass = await request(app).post("/api/auth/login").send({
      email: "real@example.com",
      password: "WrongPassword!"
    });
    const unknownEmail = await request(app).post("/api/auth/login").send({
      email: "nobody@example.com",
      password: "WrongPassword!"
    });

    expect(wrongPass.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPass.body.error.message).toBe("Invalid email or password");
    expect(unknownEmail.body.error.message).toBe(wrongPass.body.error.message);
  });

  it("TC-AUTH-05: rotates refresh tokens and revokes session on replay reuse", async () => {
    const reg = await request(app).post("/api/auth/register").send({
      name: "Rotate Tester",
      email: "rotate@example.com",
      password: "StrongPassword123!"
    });
    const oldCookie = reg.headers["set-cookie"][0].split(";")[0];

    const firstRefresh = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", [oldCookie]);
    expect(firstRefresh.status).toBe(200);
    const newCookie = firstRefresh.headers["set-cookie"][0].split(";")[0];
    expect(newCookie).not.toBe(oldCookie);

    // Replay old cookie — must fail and revoke active session
    const replay = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", [oldCookie]);
    expect(replay.status).toBe(401);
    expect(replay.body.error.code).toBe("TOKEN_REUSE_DETECTED");

    // Even the rotated cookie must now be revoked
    const afterRevoke = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", [newCookie]);
    expect(afterRevoke.status).toBe(401);
  });

  it("TC-AUTH-06: provisions isolated demo sandboxes with 4 seeded templates each", async () => {
    const d1 = await request(app).post("/api/auth/demo");
    const d2 = await request(app).post("/api/auth/demo");

    expect(d1.status).toBe(201);
    expect(d2.status).toBe(201);
    expect(d1.body.user.id).not.toBe(d2.body.user.id);
    expect(d1.body.seededBoards).toHaveLength(4);
    expect(d2.body.seededBoards).toHaveLength(4);

    // Demo user 2 cannot read demo user 1's private board
    const crossRead = await request(app)
      .get(`/api/boards/${d1.body.seededBoards[0].roomId}`)
      .set("Authorization", `Bearer ${d2.body.accessToken}`);
    expect(crossRead.status).toBe(403);
  });
});
