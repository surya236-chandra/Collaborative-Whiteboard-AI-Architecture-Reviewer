import http from "http";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { io as createClientSocket } from "socket.io-client";
import { createApp } from "../app.js";
import { attachSockets } from "../sockets/boardSocket.js";
import { clearTestDB, setupTestDB, teardownTestDB } from "./setup.js";

function waitForEvent(socket, event, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout waiting for ${event}`)), timeoutMs);
    socket.once(event, (data) => {
      clearTimeout(timer);
      resolve(data);
    });
  });
}

async function registerUser(app, name, email) {
  const res = await request(app).post("/api/auth/register").send({
    name,
    email,
    password: "StrongPassword123!"
  });
  return res.body;
}

describe("Phase 3 Real-Time Collaboration & Socket.io Security (TC-WS-01..06)", () => {
  let app;
  let httpServer;
  let ioServer;
  let port;
  const openSockets = [];

  function connectSocket(token) {
    const client = createClientSocket(`http://127.0.0.1:${port}`, {
      auth: token ? { token } : {},
      transports: ["websocket"],
      reconnection: false
    });
    openSockets.push(client);
    return client;
  }

  beforeAll(async () => {
    await setupTestDB();
  });

  beforeEach(async () => {
    await clearTestDB();
    app = createApp();
    httpServer = http.createServer(app);
    ioServer = attachSockets(httpServer, app);
    await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
    port = httpServer.address().port;
  });

  afterEach(async () => {
    while (openSockets.length) {
      const s = openSockets.pop();
      s.disconnect();
    }
    if (ioServer) await ioServer.close();
    if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
  });

  afterAll(async () => {
    await teardownTestDB();
  });

  it("TC-WS-01: rejects forged JWT on handshake and blocks unauthenticated guest on private room", async () => {
    const owner = await registerUser(app, "Owner", "ws-owner1@example.com");
    const boardRes = await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ title: "Private Socket Board" });
    const roomId = boardRes.body.board.roomId;

    // Invalid JWT rejected at handshake
    const badSocket = connectSocket("not.a.valid.jwt");
    const err = await waitForEvent(badSocket, "connect_error");
    expect(err.message).toContain("UNAUTHORIZED");

    // Tokenless guest blocked from joining private room
    const guestSocket = connectSocket(null);
    await waitForEvent(guestSocket, "connect");
    const roomErrPromise = waitForEvent(guestSocket, "room-error");
    guestSocket.emit("join-room", { roomId });
    const roomErr = await roomErrPromise;
    expect(roomErr.code).toBe("UNAUTHORIZED");
  });

  it("TC-WS-02 & TC-WS-04 & TC-WS-06: authenticates peers, prevents cursor spoofing, syncs deltas, cleans up disconnect", async () => {
    const owner = await registerUser(app, "Maya", "maya-ws@example.com");
    const editor = await registerUser(app, "Arjun", "arjun-ws@example.com");

    const boardRes = await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ title: "Live Sync Room", templateId: "mern-ecommerce" });
    const roomId = boardRes.body.board.roomId;

    await request(app)
      .patch(`/api/boards/${roomId}/sharing`)
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ addCollaborator: { email: "arjun-ws@example.com", role: "editor" } })
      .expect(200);

    const sOwner = connectSocket(owner.accessToken);
    const sEditor = connectSocket(editor.accessToken);
    await Promise.all([waitForEvent(sOwner, "connect"), waitForEvent(sEditor, "connect")]);

    const ownerStateP = waitForEvent(sOwner, "room-state");
    sOwner.emit("join-room", { roomId });
    await ownerStateP;

    const editorStateP = waitForEvent(sEditor, "room-state");
    sEditor.emit("join-room", { roomId });
    const editorState = await editorStateP;
    expect(editorState.activeUsers).toHaveLength(2);

    // TC-WS-02: Editor tries to spoof cursor identity -> server stamps real Arjun identity
    const cursorP = waitForEvent(sOwner, "cursor-move");
    sEditor.emit("cursor-move", {
      roomId,
      x: 240,
      y: 180,
      userId: owner.user.id,
      name: "Spoofed Admin"
    });
    const receivedCursor = await cursorP;
    expect(receivedCursor.userId).toBe(editor.user.id);
    expect(receivedCursor.name).toBe("Arjun");

    // TC-WS-04: Owner sends granular node-move delta -> Editor receives incremented revision
    const deltaP = waitForEvent(sEditor, "canvas-delta");
    sOwner.emit("canvas-delta", {
      roomId,
      baseVersion: 1,
      opType: "node-move",
      payload: { id: "n_client", position: { x: 420, y: 260 } }
    });
    const receivedDelta = await deltaP;
    expect(receivedDelta.opType).toBe("node-move");
    expect(receivedDelta.version).toBe(2);
    expect(receivedDelta.payload.position).toEqual({ x: 420, y: 260 });

    // TC-WS-06: Editor disconnects -> Owner immediately receives room-users with only 1 user
    const usersAfterDisconnectP = waitForEvent(sOwner, "room-users");
    sEditor.disconnect();
    const usersAfter = await usersAfterDisconnectP;
    expect(usersAfter.users).toHaveLength(1);
    expect(usersAfter.users[0].userId).toBe(owner.user.id);
  });

  it("TC-WS-03 & TC-WS-05: blocks viewer canvas writes and throttles room-chat floods", async () => {
    const owner = await registerUser(app, "Owner", "ws-owner3@example.com");
    const viewer = await registerUser(app, "Viewer", "ws-viewer3@example.com");

    const boardRes = await request(app)
      .post("/api/boards")
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ title: "Viewer Guard Room" });
    const roomId = boardRes.body.board.roomId;

    await request(app)
      .patch(`/api/boards/${roomId}/sharing`)
      .set("Authorization", `Bearer ${owner.accessToken}`)
      .send({ addCollaborator: { email: "ws-viewer3@example.com", role: "viewer" } })
      .expect(200);

    const sViewer = connectSocket(viewer.accessToken);
    await waitForEvent(sViewer, "connect");
    const stateP = waitForEvent(sViewer, "room-state");
    sViewer.emit("join-room", { roomId });
    await stateP;

    // TC-WS-03: Viewer write rejected with FORBIDDEN
    const forbiddenP = waitForEvent(sViewer, "room-error");
    sViewer.emit("canvas-delta", {
      roomId,
      baseVersion: 1,
      opType: "node-upsert",
      payload: { node: { id: "n_hack", position: { x: 0, y: 0 }, data: { label: "Hack", archType: "server" } } }
    });
    const forbidden = await forbiddenP;
    expect(forbidden.code).toBe("FORBIDDEN");

    // TC-WS-05: Sending 6 chat messages within 10s triggers RATE_LIMITED on 6th
    const rateLimitedP = waitForEvent(sViewer, "room-error");
    for (let i = 1; i <= 6; i++) {
      sViewer.emit("room-chat", { roomId, message: `Ping ${i}` });
    }
    const rateLimited = await rateLimitedP;
    expect(rateLimited.code).toBe("RATE_LIMITED");
  });
});
