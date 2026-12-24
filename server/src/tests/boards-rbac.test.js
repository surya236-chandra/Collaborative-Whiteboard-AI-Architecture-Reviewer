import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { BoardSnapshot } from "../models/BoardSnapshot.js";
import { Review } from "../models/Review.js";
import { clearTestDB, setupTestDB, teardownTestDB } from "./setup.js";

async function createUser(app, name, email) {
  const res = await request(app).post("/api/auth/register").send({
    name,
    email,
    password: "StrongPassword123!"
  });
  return res.body;
}

describe("Phase 1 Boards RBAC, Optimistic Concurrency & Atlas M0 Caps", () => {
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

  it("TC-RBAC-01..04: enforces Owner / Editor / Viewer permissions & blocks private IDOR", async () => {
    const owner = await createUser(app, "Owner", "owner@example.com");
    const editor = await createUser(app, "Editor", "editor@example.com");
    const viewer = await createUser(app, "Viewer", "viewer@example.com");
    const stranger = await createUser(app, "Stranger", "stranger@example.com");

    const created = await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ title: "Core Infra", templateId: "mern-ecommerce" });
    expect(created.status).toBe(201);
    const { roomId, nodes, edges } = created.body.board;

    // TC-RBAC-01: Stranger blocked
    const idor = await request(app)
      .get(`/api/boards/${roomId}`)
      .set("Authorization", `Bearer ${stranger.accessToken}`);
    expect(idor.status).toBe(403);

    // Owner shares with Editor and Viewer
    await request(app)
      .patch(`/api/boards/${roomId}/sharing`)
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ addCollaborator: { email: "editor@example.com", role: "editor" } })
      .expect(200);

    await request(app)
      .patch(`/api/boards/${roomId}/sharing`)
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ addCollaborator: { email: "viewer@example.com", role: "viewer" } })
      .expect(200);

    // TC-RBAC-02: Viewer can read, cannot edit
    await request(app)
      .get(`/api/boards/${roomId}`)
      .set("Authorization", `Bearer ${viewer.accessToken}`)
      .expect(200);

    await request(app)
      .put(`/api/boards/${roomId}`)
      .set("Authorization", `Bearer ${viewer.accessToken}`)
      .send({ nodes, edges, expectedVersion: 1 })
      .expect(403);

    // TC-RBAC-03: Editor can edit, cannot delete
    const editRes = await request(app)
      .put(`/api/boards/${roomId}`)
      .set("Authorization", `Bearer ${editor.accessToken}`)
      .send({ title: "Core Infra v2", nodes, edges, expectedVersion: 1 });
    expect(editRes.status).toBe(200);
    expect(editRes.body.board.version).toBe(2);

    await request(app)
      .delete(`/api/boards/${roomId}`)
      .set("Authorization", `Bearer ${editor.accessToken}`)
      .expect(403);

    // TC-RBAC-04: Editor cannot change sharing settings
    await request(app)
      .patch(`/api/boards/${roomId}/sharing`)
      .set("Authorization", `Bearer ${editor.accessToken}`)
      .send({ isPublicReadOnly: true })
      .expect(403);
  });

  it("TC-RBAC-05 & TC-RBAC-06: public read-only link + Fork + Owner delete cascade", async () => {
    const owner = await createUser(app, "Owner", "owner2@example.com");
    const other = await createUser(app, "Other", "other2@example.com");

    const created = await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ title: "Public System", templateId: "rag-ai-pipeline" });
    const { id: boardId, roomId } = created.body.board;

    await request(app)
      .patch(`/api/boards/${roomId}/sharing`)
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ isPublicReadOnly: true })
      .expect(200);

    // Guest read without token works
    const guestRead = await request(app).get(`/api/boards/${roomId}`);
    expect(guestRead.status).toBe(200);
    expect(guestRead.body.board.role).toBe("viewer");

    // Authenticated user can fork
    const forkRes = await request(app)
      .post(`/api/boards/${roomId}/fork`)
      .set("Authorization", `Bearer ${other.accessToken}`);
    expect(forkRes.status).toBe(201);
    expect(forkRes.body.board.roomId).not.toBe(roomId);
    expect(forkRes.body.board.role).toBe("owner");

    // Create snapshot & mock review, then delete board and verify cascade
    await request(app)
      .post(`/api/boards/${roomId}/snapshots`)
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ label: "v1 baseline" })
      .expect(201);

    await Review.create({
      boardId,
      requestedBy: owner.user.id,
      graphHash: "abc123",
      focusMode: "general",
      provider: "static-fallback",
      score: 80,
      summary: "Test summary"
    });

    await request(app)
      .delete(`/api/boards/${roomId}`)
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .expect(200);

    expect(await BoardSnapshot.countDocuments({ boardId })).toBe(0);
    expect(await Review.countDocuments({ boardId })).toBe(0);
  });

  it("TC-SYNC-01 & TC-M0-01: optimistic concurrency 409 conflict & FIFO 10-snapshot cap", async () => {
    const owner = await createUser(app, "SyncOwner", "sync@example.com");
    const created = await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ title: "Concurrency Board" });
    const { id: boardId, roomId } = created.body.board;

    const ok = await request(app)
      .put(`/api/boards/${roomId}`)
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ nodes: [], edges: [], expectedVersion: 1 });
    expect(ok.status).toBe(200);
    expect(ok.body.board.version).toBe(2);

    // Stale expectedVersion: 1 must return 409 VERSION_CONFLICT with latestBoard
    const conflict = await request(app)
      .put(`/api/boards/${roomId}`)
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ nodes: [], edges: [], expectedVersion: 1 });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe("VERSION_CONFLICT");
    expect(conflict.body.latestBoard.version).toBe(2);

    // Create 12 snapshots -> only newest 10 retained (TC-M0-01)
    for (let i = 1; i <= 12; i++) {
      await request(app)
        .post(`/api/boards/${roomId}/snapshots`)
        .set("Authorization", `Bearer ${owner.accessToken}`)
        .send({ label: `Snap ${i}` })
        .expect(201);
    }
    expect(await BoardSnapshot.countDocuments({ boardId })).toBe(10);

    // Restore snapshot increments version (TC-SYNC-02)
    const listSnaps = await request(app)
      .get(`/api/boards/${roomId}/snapshots`)
      .set("Authorization", `Bearer ${owner.accessToken}`);
    const restore = await request(app)
      .post(`/api/boards/${roomId}/snapshots/${listSnaps.body.snapshots[0].id}/restore`)
      .set("Authorization", `Bearer ${owner.accessToken}`);
    expect(restore.status).toBe(200);
    expect(restore.body.board.version).toBe(3);
  });

  it("TC-M0-03: enforces max 25 owned boards per user", async () => {
    const owner = await createUser(app, "LimitOwner", "limit@example.com");
    for (let i = 1; i <= 25; i++) {
      const res = await request(app)
        .post("/api/boards")
        .set("Authorization", `Bearer ${owner.accessToken}`)
        .send({ title: `Board ${i}` });
      expect(res.status).toBe(201);
    }
    const overflow = await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ title: "Board 26" });
    expect(overflow.status).toBe(403);
    expect(overflow.body.error.code).toBe("BOARD_LIMIT_REACHED");
  });
});
