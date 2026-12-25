import http from "http";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { io as ioClient } from "socket.io-client";
import { createApp } from "../app.js";
import { attachSockets } from "../sockets/boardSocket.js";
import { Board } from "../models/Board.js";
import { clearTestDB, setupTestDB, teardownTestDB } from "./setup.js";

const ADMIN_EMAIL = "suryachandra2362000@gmail.com";

describe("User Profile Management & Deep Security/Concurrency Edge Cases", () => {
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

  it("updates user profile safely, blocks javascript: XSS URLs, and exports GDPR account JSON", async () => {
    const reg = await request(app).post("/api/auth/register").send({
      name: "Surya Dev",
      email: "profile@example.com",
      password: "StrongPassword123!"
    });
    const token = reg.body.accessToken;

    // Reject javascript: XSS protocol in githubUrl / websiteUrl
    const xssRes = await request(app)
      .patch("/api/auth/profile")
      .set("Authorization", `Bearer ${token}`)
      .send({ githubUrl: "javascript:alert(1)" });
    expect(xssRes.status).toBe(400);
    expect(xssRes.body.error.code).toBe("VALIDATION_ERROR");

    // Valid profile update
    const updated = await request(app)
      .patch("/api/auth/profile")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Surya Architect",
        headline: "Staff Distributed Systems Engineer",
        bio: "Building real-time cloud architecture tools.",
        avatarColor: "#38BDF8",
        githubUrl: "https://github.com/surya236-chandra",
        websiteUrl: "https://archboard-ai-theta.vercel.app",
        preferredTheme: "light"
      });
    expect(updated.status).toBe(200);
    expect(updated.body.user.name).toBe("Surya Architect");
    expect(updated.body.user.headline).toBe("Staff Distributed Systems Engineer");
    expect(updated.body.user.preferredTheme).toBe("light");

    // Create a board and verify GDPR JSON export includes it without secrets
    await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Exportable Board", templateId: "mern-ecommerce" })
      .expect(201);

    const exp = await request(app)
      .get("/api/auth/export-data")
      .set("Authorization", `Bearer ${token}`);
    expect(exp.status).toBe(200);
    expect(exp.body.profile.email).toBe("profile@example.com");
    expect(exp.body.profile.passwordHash).toBeUndefined();
    expect(exp.body.boards).toHaveLength(1);
    expect(exp.body.boards[0].title).toBe("Exportable Board");
  });

  it("changes password with validation, blocks demo password change, and invalidates all devices on logout-all", async () => {
    const reg = await request(app).post("/api/auth/register").send({
      name: "Sec User",
      email: "sec@example.com",
      password: "InitialPassword123!"
    });
    const token = reg.body.accessToken;

    // Wrong current password rejected
    await request(app)
      .post("/api/auth/change-password")
      .set("Authorization", `Bearer ${token}`)
      .send({ currentPassword: "WrongPassword!", newPassword: "NewStrongPassword456!" })
      .expect(401);

    // Same password rejected
    await request(app)
      .post("/api/auth/change-password")
      .set("Authorization", `Bearer ${token}`)
      .send({ currentPassword: "InitialPassword123!", newPassword: "InitialPassword123!" })
      .expect(400);

    // Valid password change issues fresh session
    const chg = await request(app)
      .post("/api/auth/change-password")
      .set("Authorization", `Bearer ${token}`)
      .send({ currentPassword: "InitialPassword123!", newPassword: "NewStrongPassword456!" });
    expect(chg.status).toBe(200);
    expect(chg.body.accessToken).toBeTruthy();

    // Sign out all devices invalidates active access token via tokenValidAfter + Redis jti
    await request(app)
      .post("/api/auth/logout-all")
      .set("Authorization", `Bearer ${chg.body.accessToken}`)
      .expect(200);

    const afterLogoutAll = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${chg.body.accessToken}`);
    expect(afterLogoutAll.status).toBe(401);

    // Demo account blocked from password change
    const demo = await request(app).post("/api/auth/demo").expect(201);
    const demoPass = await request(app)
      .post("/api/auth/change-password")
      .set("Authorization", `Bearer ${demo.body.accessToken}`)
      .send({ currentPassword: "any", newPassword: "NewStrongPassword456!" });
    expect(demoPass.status).toBe(403);
    expect(demoPass.body.error.code).toBe("DEMO_RESTRICTED");
  });

  it("handles self-delete account cascade, blocks admin self-delete, and returns 400 on malformed JSON", async () => {
    // EDGE-03: Malformed JSON returns 400 INVALID_JSON instead of 500
    const badJson = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{invalid_json");
    expect(badJson.status).toBe(400);
    expect(badJson.body.error.code).toBe("INVALID_JSON");

    // Admin cannot self-delete
    const admin = await request(app).post("/api/auth/register").send({
      name: "Admin",
      email: ADMIN_EMAIL,
      password: "AdminPassword123!"
    });
    const adminDel = await request(app)
      .delete("/api/auth/account")
      .set("Authorization", `Bearer ${admin.body.accessToken}`)
      .send({ confirmation: "DELETE", password: "AdminPassword123!" });
    expect(adminDel.status).toBe(400);
    expect(adminDel.body.error.code).toBe("ADMIN_SELF_DELETE_BLOCKED");

    // Regular user deletes account & cascades owned boards
    const user = await request(app).post("/api/auth/register").send({
      name: "Delete Me",
      email: "deleteme@example.com",
      password: "DeletePassword123!"
    });
    const boardRes = await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${user.body.accessToken}`)
      .send({ title: "Will Cascade" })
      .expect(201);

    await request(app)
      .delete("/api/auth/account")
      .set("Authorization", `Bearer ${user.body.accessToken}`)
      .send({ confirmation: "DELETE", password: "DeletePassword123!" })
      .expect(200);

    expect(await Board.findById(boardRes.body.board.id)).toBeNull();
    await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${user.body.accessToken}`)
      .expect(401);
  });

  it("EDGE-01 & EDGE-06: rejects suspended and revoked-jti users on Socket.io and blocks inviting suspended collaborators", async () => {
    const httpServer = http.createServer(app);
    attachSockets(httpServer, app);
    await new Promise((resolve) => httpServer.listen(0, resolve));
    const port = httpServer.address().port;

    try {
      const admin = await request(app).post("/api/auth/register").send({
        name: "Admin",
        email: ADMIN_EMAIL,
        password: "AdminPassword123!"
      });
      const target = await request(app).post("/api/auth/register").send({
        name: "Socket Target",
        email: "socktarget@example.com",
        password: "UserPassword123!"
      });

      const board = await request(app)
        .post("/api/boards")
        .set("Authorization", `Bearer ${admin.body.accessToken}`)
        .send({ title: "Share Guard Board" })
        .expect(201);

      // Suspend user -> invite must be rejected (EDGE-06) AND socket handshake must fail (EDGE-01)
      await request(app)
        .patch(`/api/admin/users/${target.body.user.id}/status`)
        .set("Authorization", `Bearer ${admin.body.accessToken}`)
        .send({ isSuspended: true })
        .expect(200);

      const inviteRes = await request(app)
        .patch(`/api/boards/${board.body.board.roomId}/sharing`)
        .set("Authorization", `Bearer ${admin.body.accessToken}`)
        .send({ addCollaborator: { email: "socktarget@example.com", role: "editor" } });
      expect(inviteRes.status).toBe(400);
      expect(inviteRes.body.error.code).toBe("INVALID_COLLABORATOR");

      const sockErr = await new Promise((resolve) => {
        const client = ioClient(`http://127.0.0.1:${port}`, {
          auth: { token: target.body.accessToken },
          reconnection: false
        });
        client.on("connect_error", (err) => {
          client.close();
          resolve(err.message);
        });
        client.on("connect", () => {
          client.close();
          resolve("CONNECTED_UNEXPECTEDLY");
        });
      });
      expect(sockErr).toBe("UNAUTHORIZED");

      // Logout revokes jti -> Socket.io handshake rejected (EDGE-01)
      const adminToken = admin.body.accessToken;
      await request(app)
        .post("/api/auth/logout")
        .set("Authorization", `Bearer ${adminToken}`)
        .expect(200);

      const revokedErr = await new Promise((resolve) => {
        const client = ioClient(`http://127.0.0.1:${port}`, {
          auth: { token: adminToken },
          reconnection: false
        });
        client.on("connect_error", (err) => {
          client.close();
          resolve(err.message);
        });
        client.on("connect", () => {
          client.close();
          resolve("CONNECTED_UNEXPECTEDLY");
        });
      });
      expect(revokedErr).toBe("UNAUTHORIZED");
    } finally {
      await new Promise((resolve) => httpServer.close(resolve));
    }
  });
});
