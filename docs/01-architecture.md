# 01 — Architecture Specification: ArchBoard AI

> **Status:** Approved Target Architecture (v1.0)  
> **Stack Mandate:** 100% Free Tier (\$0/month, no credit-card-gated APIs or SaaS)  
> **Navigation:** [Docs Index](./README.md) | [02 — Security & Tests](./02-security-rules-and-test-cases.md) | [03 — Graphical Architecture](./03-graphical-architecture.md) | [04 — Anti-Hallucination](./04-anti-hallucination-and-spec-compliance-protocol.md) | [05 — Memory](./05-memory-update-and-recall.md)

---

## 1. System Purpose & Core Value Proposition

**ArchBoard AI** is a real-time collaborative system design whiteboard and AI architecture reviewer built as a flagship full-stack resume project. Developers collaborate simultaneously on interactive distributed-system diagrams, receive instantaneous deterministic architecture linting as they draw, generate starter diagrams from natural-language prompts, and trigger grounded AI architecture critiques with 1-click canvas fix patches and starter boilerplate code.

### Key Architectural Pillars
1. **Real-Time Multi-User Whiteboard:** Node-based diagramming (`@xyflow/react`), granular Socket.io delta synchronization with optimistic concurrency control (`board.version`), live cursors, selection rings, viewport Follow Mode, and Undo/Redo history.
2. **Dual-Layer Architecture Review Engine:**
   - **Layer 1 (Deterministic Static Linter — Zero API Quota):** Shared pure-JS graph analyzer (`@archboard/shared`) detects anti-patterns instantaneously on both client and server (`RULE-01` through `RULE-08`).
   - **Layer 2 (Grounded Gemini AI Reviewer — Free Tier):** `@google/genai` with strict JSON schema output, SHA-256 content-addressed response caching, prompt-injection sandboxing, post-generation node/edge ID verification, 1-click `suggestedPatches`, and automatic fallback to `gemini-2.5-flash-lite` or the local static report.
3. **Zero-Friction Recruiter Experience:** One-click **Demo Sandbox Login** with 4 pre-loaded architecture templates (including an intentionally flawed *"Fix Me! Anti-Pattern Monolith"*), public read-only sharing with 1-click Fork, multi-format developer exports (PNG, SVG, Mermaid.js, JSON, Markdown RFC), and Render cold-start awareness (`ServerWakeupBanner`).

---

## 2. 100% Free-Tier Tech Stack & Operational Budgets

| Layer | Technology / Service | License / Tier | Hard Free-Tier Limit | Architectural Strategy to Stay Free |
| :--- | :--- | :--- | :--- | :--- |
| **Monorepo** | npm Workspaces (`shared`, `client`, `server`) | Built-in npm | Unlimited | Single source of truth for Zod schemas, graph analyzer, and Mermaid exporter |
| **Frontend** | React 18+, Vite, Tailwind CSS, `lucide-react` | MIT | Unlimited | Code-split routes & lazy-load syntax highlighter |
| **Canvas Engine** | `@xyflow/react` (v12), `@dagrejs/dagre`, `html-to-image` | MIT | Unlimited | Client-side auto-layout & vector/raster export with zero backend rendering cost |
| **Client State** | Zustand, Axios, `socket.io-client`, `prism-react-renderer` | MIT | Unlimited | Atomic selectors prevent re-rendering entire canvas on cursor moves |
| **Backend** | Node.js 20 LTS, Express 4/5, `socket.io`, `zod`, `pino` | MIT | Unlimited | Single process handles REST + WebSocket upgrades on Render Free Web Service |
| **Database** | MongoDB Atlas M0 Sandbox + Mongoose | Free Forever | **512 MB** storage, 500 max connections | Hard caps: ≤ 150 nodes, ≤ 300 edges, ≤ 10 snapshots/board (FIFO), ≤ 25 reviews/board (FIFO) |
| **Auth & Security** | `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `helmet`, `cors`, `express-rate-limit` | MIT | Unlimited | Short-lived access JWT (15m) + HTTP-only refresh cookie (7d) + Socket JWT handshake |
| **Gen AI** | `@google/genai` via Google AI Studio | Free Tier | Free RPM / RPD caps | Primary `gemini-2.5-flash` → fallback `gemini-2.5-flash-lite` → static fallback; SHA-256 cache (`X-Cache: HIT`) |
| **Frontend Host** | Vercel Hobby | Free | 100 GB bandwidth/mo | Root `.` or workspace build `npm run build -w client`; SPA rewrite rules |
| **Backend Host** | Render Free Web Service | Free | 750 hrs/mo; sleeps after 15m idle | `/api/health` wake-up probe + non-blocking `ServerWakeupBanner` |
| **CI & Testing** | GitHub Actions, Vitest, Supertest, `mongodb-memory-server` | Free (public repos) | 2,000 min/mo (private) | Zero Atlas calls during CI; ephemeral in-memory MongoDB per test suite |

---

## 3. Monorepo Folder Structure

```text
archboard-ai/
├── package.json                          # npm workspaces: ["shared", "client", "server"]
├── .github/
│   └── workflows/
│       └── ci.yml                        # Free GitHub Actions: lint + test + build
├── docs/                                 # Engineering specs (01 through 05 + README)
├── shared/                               # @archboard/shared (pure ESM JS, zero Node-only deps)
│   ├── package.json
│   └── src/
│       ├── index.js                      # Public barrel exports
│       ├── constants.js                  # NODE_TYPES, EDGE_TYPES, LIMITS, FOCUS_MODES
│       ├── schemas.js                    # Zod contracts for nodes, edges, deltas, AI review, patches
│       ├── graphAnalyzer.js              # Deterministic static linter (RULE-01..08) & canonicalizer
│       ├── mermaidExporter.js            # Canvas JSON -> Mermaid flowchart generator
│       └── templates.js                  # 4 pre-built starter architecture templates
├── client/                               # React + Vite SPA (@archboard/client)
│   ├── index.html
│   ├── vite.config.js
│   ├── vercel.json                       # SPA fallback rewrite to /index.html
│   ├── .env.example
│   ├── package.json
│   └── src/
│       ├── main.jsx
│       ├── App.jsx
│       ├── index.css
│       ├── components/
│       │   ├── auth/
│       │   │   └── ProtectedRoute.jsx
│       │   ├── canvas/
│       │   │   ├── WhiteboardCanvas.jsx  # React Flow container, zoom/pan, keyboard shortcuts
│       │   │   ├── CustomArchNode.jsx    # Styled architecture node w/ issue pulse + selection ring
│       │   │   ├── CloudZoneNode.jsx     # Resizable VPC / Subnet / Cluster parent group node
│       │   │   ├── NodePalette.jsx       # Drag/click component library + template loader
│       │   │   ├── CommandPalette.jsx    # Ctrl+K quick node insert & action launcher
│       │   │   ├── CanvasToolbar.jsx     # Undo/Redo, Auto-Layout, Linter Badge, Export, Share, Snapshots
│       │   │   ├── LiveCursors.jsx       # Collaborator cursor overlay (throttled)
│       │   │   ├── CollaboratorBar.jsx   # Active avatars + Follow Mode + Connection pill
│       │   │   ├── RoomChatDrawer.jsx    # Ephemeral room chat + pinned node comments
│       │   │   └── SnapshotDrawer.jsx    # Named board snapshots (max 10) + restore
│       │   ├── ai/
│       │   │   ├── AISidebar.jsx         # Focus selector, score badge, issue list, history tab
│       │   │   ├── ReviewScoreCard.jsx   # Score gauge + SVG progression sparkline
│       │   │   ├── IssueCard.jsx         # Click-to-highlight node + 1-click "Apply Fix" patch
│       │   │   ├── BoilerplateViewer.jsx # Syntax-highlighted code viewer + copy/download
│       │   │   └── GenerateDiagramModal.jsx # Text-to-Architecture AI generator modal
│       │   └── layout/
│       │       ├── Navbar.jsx            # Theme toggle, board title, Copy Invite Link, Share modal
│       │       ├── ShareModal.jsx        # Role management (owner/editor/viewer) + public read-only toggle
│       │       └── ServerWakeupBanner.jsx # Render free-tier cold-start detector (>2s /api/health)
│       ├── pages/
│       │   ├── LandingPage.jsx
│       │   ├── AuthPage.jsx
│       │   ├── DashboardPage.jsx
│       │   └── BoardPage.jsx
│       ├── store/
│       │   ├── useAuthStore.js           # User profile, access token, demo login/refresh/logout
│       │   ├── useBoardStore.js          # Nodes, edges, version, undo/redo stacks, dirty state, snapshots
│       │   ├── useCollabStore.js         # Active users, cursors, selections, followUserId, chat, connectionState
│       │   └── useAIStore.js             # Active review, history, highlightedIds, loading/fallback states
│       ├── services/
│       │   ├── api.js                    # Axios instance + silent JWT refresh interceptor
│       │   └── socket.js                 # Authenticated Socket.io singleton + throttled emitters
│       └── utils/
│           ├── autoLayout.js             # @dagrejs/dagre horizontal/vertical auto-layout
│           ├── exportBoard.js            # PNG/SVG (html-to-image), JSON, Mermaid, Markdown RFC
│           └── patchApplier.js           # Applies AI suggestedPatches cleanly onto React Flow graph
└── server/                               # Express + Socket.io API (@archboard/server)
    ├── .env.example
    ├── package.json
    ├── vitest.config.js
    └── src/
        ├── server.js                     # HTTP server bootstrap, graceful SIGTERM shutdown
        ├── app.js                        # Express app factory (importable by Supertest without listening)
        ├── config/
        │   ├── env.js                    # Zod-validated environment configuration
        │   ├── db.js                     # MongoDB Atlas connection w/ retry + state tracking
        │   └── logger.js                 # Pino structured JSON logger
        ├── models/
        │   ├── User.js
        │   ├── Board.js
        │   ├── BoardSnapshot.js
        │   └── Review.js
        ├── middleware/
        │   ├── authMiddleware.js         # verifyAccessToken + optionalAuth
        │   ├── boardRbacMiddleware.js    # Resolves owner / editor / viewer / public_readonly
        │   ├── validateMiddleware.js     # Generic Zod body/params/query validator
        │   ├── rateLimiter.js            # Multi-tier limiters (global, auth, AI)
        │   ├── requestIdMiddleware.js    # X-Request-Id correlation header
        │   └── errorHandler.js           # Normalized RFC-style JSON error responder
        ├── controllers/
        │   ├── authController.js
        │   ├── boardController.js
        │   ├── snapshotController.js
        │   └── aiController.js
        ├── routes/
        │   ├── healthRoutes.js
        │   ├── authRoutes.js
        │   ├── boardRoutes.js
        │   └── aiRoutes.js
        ├── sockets/
        │   ├── socketAuth.js             # io.use JWT handshake verification
        │   └── boardSocket.js            # Room RBAC, delta sync, rate throttle, debounced autosave
        ├── services/
        │   ├── demoSeedService.js        # Isolated demo user/board provisioning & reset
        │   ├── graphHashService.js       # Canonical SHA-256 graph+prompt hashing
        │   ├── promptGuardService.js     # Prompt-injection delimiter wrapping & sanitization
        │   ├── reviewValidatorService.js # Post-LLM Zod & node/edge ID grounding verifier
        │   └── geminiService.js          # @google/genai review + text-to-arch + model/static fallbacks
        └── tests/                        # Automated Vitest + Supertest + Socket.io test suites
            ├── setup.js
            ├── auth.test.js
            ├── boards-rbac.test.js
            ├── snapshots.test.js
            ├── socket-collab.test.js
            ├── ai-pipeline.test.js
            └── security-hardening.test.js
```

---

## 4. Canonical Domain Constants (`@archboard/shared`)

### 4.1 Architecture Node Types (`NODE_TYPES`)
| `type` Key | Display Label | Role in Static Linter & AI Prompt |
| :--- | :--- | :--- |
| `client` | Client / Browser / Mobile | Traffic entry point; must never connect directly to `database` |
| `load_balancer` | Load Balancer / CDN | Distributes traffic across `server` / `api_gateway` replicas |
| `api_gateway` | API Gateway / Reverse Proxy | Auth termination, rate limiting, routing edge |
| `server` | Backend Service / API | Compute tier; checked for SPOF & long sync chains |
| `database` | Database (SQL / NoSQL) | Persistent store; checked for direct client access & read caching |
| `cache` | In-Memory Cache (Redis) | Read-latency reduction & session/pub-sub store |
| `queue` | Message Queue / Broker | Asynchronous decoupling (Kafka / RabbitMQ / SQS) |
| `external_api` | External AI / 3rd-Party API | Third-party dependency; checked for timeouts/fallbacks/queues |
| `storage` | Object / Blob Storage | Static media / file storage (S3 / R2 / Bucket) |
| `note` | Architecture Note | Non-executable documentation annotation (ignored by topology rules) |
| `zone` | Cloud Zone / VPC Container | Parent grouping container (`parentId` in React Flow; visual boundary) |

### 4.2 Hard Resource & Storage Limits (`LIMITS`)
| Parameter | Limit | Purpose |
| :--- | :--- | :--- |
| `MAX_NODES_PER_BOARD` | `150` | Prevents browser lag, AI token overflow, and Atlas M0 bloat |
| `MAX_EDGES_PER_BOARD` | `300` | Bounds graph traversal and payload size |
| `MAX_NODE_LABEL_LENGTH` | `80` chars | Prevents prompt stuffing & UI overflow |
| `MAX_NODE_NOTES_LENGTH` | `400` chars | Bounds metadata sent to Gemini |
| `MAX_BOARD_TITLE_LENGTH` | `120` chars | Clean UI and DB indexing |
| `MAX_CUSTOM_PROMPT_LENGTH` | `500` chars | Controls Gemini input size and injection surface |
| `MAX_SNAPSHOTS_PER_BOARD` | `10` | FIFO eviction protects MongoDB Atlas 512 MB cap |
| `MAX_REVIEWS_PER_BOARD` | `25` | FIFO eviction protects MongoDB Atlas 512 MB cap |
| `MAX_BOARDS_PER_USER` | `25` | Prevents free-tier storage abuse |
| `MAX_HTTP_BODY_SIZE` | `100kb` | Express JSON body limit against payload DoS |
| `MAX_CHAT_MESSAGE_LENGTH` | `500` chars | Ephemeral room chat bound (not persisted to DB) |

### 4.3 Deterministic Static Linter Rules (`graphAnalyzer.js`)
Executed identically in the browser (live toolbar badge) and on the server (before calling Gemini):

| Rule ID | Severity | Detection Condition |
| :--- | :--- | :--- |
| `RULE-01` | `high` | Direct directed edge from `client` → `database` (missing API/auth tier) |
| `RULE-02` | `high` | Single `server` node with incoming degree `≥ 3` (or `client` direct) and no upstream `load_balancer` |
| `RULE-03` | `medium` | `client` connects directly to `≥ 2` distinct `server` nodes with no `api_gateway` |
| `RULE-04` | `medium` | `database` node has `≥ 2` incoming edges from compute tiers and no `cache` node connected in the graph |
| `RULE-05` | `medium` | Synchronous directed path of `≥ 4` compute/external nodes without any `queue` node along the path |
| `RULE-06` | `high` | Directed cycle detected among runtime nodes (`server`, `api_gateway`, `queue`, `database`) via DFS 3-color traversal |
| `RULE-07` | `low` | Non-`note`, non-`zone` node with total degree `0` (orphan/disconnected component) |
| `RULE-08` | `low` | Node has empty or default placeholder label (`""` or `"New Node"`) |

---

## 5. MongoDB Data Architecture (Mongoose Models)

Optimized for **MongoDB Atlas M0 (512 MB)** with strict field caps and targeted indexes.

### 5.1 `User` (`users`)
```js
{
  name: { type: String, required: true, trim: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  avatarColor: { type: String, required: true }, // Deterministic palette hex
  isDemo: { type: Boolean, default: false, index: true },
  refreshTokenHash: { type: String, default: null, select: false },
  demoExpiresAt: { type: Date, default: null, index: { expireAfterSeconds: 0 } }, // Optional TTL for ephemeral demo guests
  createdAt: Date,
  updatedAt: Date
}
```

### 5.2 `Board` (`boards`)
```js
{
  title: { type: String, required: true, default: "Untitled Architecture", trim: true, maxlength: 120 },
  roomId: { type: String, required: true, unique: true, index: true }, // nanoid(12)
  owner: { type: ObjectId, ref: "User", required: true, index: true },
  collaborators: [
    {
      user: { type: ObjectId, ref: "User", required: true },
      role: { type: String, enum: ["editor", "viewer"], default: "editor" },
      addedAt: { type: Date, default: Date.now }
    }
  ],
  isPublicReadOnly: { type: Boolean, default: false },
  version: { type: Number, required: true, default: 1 }, // Optimistic concurrency counter
  nodes: { type: [Schema.Types.Mixed], default: [] },    // Validated by Zod (<= 150)
  edges: { type: [Schema.Types.Mixed], default: [] },    // Validated by Zod (<= 300)
  lastReviewScore: { type: Number, min: 0, max: 100, default: null },
  templateId: { type: String, default: null },
  createdAt: Date,
  updatedAt: Date
}
// Compound index: { "collaborators.user": 1, updatedAt: -1 }
```

### 5.3 `BoardSnapshot` (`boardsnapshots`)
```js
{
  boardId: { type: ObjectId, ref: "Board", required: true, index: true },
  roomId: { type: String, required: true, index: true },
  label: { type: String, required: true, trim: true, maxlength: 80 },
  version: { type: Number, required: true },
  createdBy: { type: ObjectId, ref: "User", required: true },
  nodes: { type: [Schema.Types.Mixed], default: [] },
  edges: { type: [Schema.Types.Mixed], default: [] },
  createdAt: { type: Date, default: Date.now }
}
// Compound index: { boardId: 1, createdAt: -1 } — FIFO cap enforced at 10 docs/board
```

### 5.4 `Review` (`reviews`)
```js
{
  boardId: { type: ObjectId, ref: "Board", required: true, index: true },
  requestedBy: { type: ObjectId, ref: "User", required: true },
  graphHash: { type: String, required: true, index: true }, // SHA-256 of canonical graph + focusMode + customPrompt
  focusMode: { type: String, enum: ["general", "scalability", "security", "boilerplate"], default: "general" },
  customPrompt: { type: String, default: "", maxlength: 500 },
  provider: { type: String, enum: ["gemini-2.5-flash", "gemini-2.5-flash-lite", "static-fallback"], required: true },
  score: { type: Number, min: 0, max: 100, required: true },
  summary: { type: String, required: true },
  strengths: [{ type: String }],
  staticFindings: [
    {
      ruleId: String,
      severity: { type: String, enum: ["high", "medium", "low"] },
      title: String,
      affectedNodeIds: [String],
      affectedEdgeIds: [String]
    }
  ],
  issues: [
    {
      id: String,
      severity: { type: String, enum: ["high", "medium", "low"] },
      category: { type: String, enum: ["scalability", "security", "reliability", "performance", "maintainability"] },
      title: String,
      description: String,
      recommendation: String,
      affectedNodeIds: [String],
      affectedEdgeIds: [String]
    }
  ],
  suggestedPatches: [
    {
      id: String,
      title: String,
      rationale: String,
      operations: [Schema.Types.Mixed] // Validated addNode / addEdge / updateNode ops
    }
  ],
  boilerplateCode: {
    language: String,
    filename: String,
    code: String
  },
  createdAt: { type: Date, default: Date.now }
}
// Compound index: { boardId: 1, graphHash: 1, createdAt: -1 } — Instant SHA-256 cache lookup; FIFO cap 25/board
```

---

## 6. REST API Contract

All JSON error responses follow one consistent structure:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable explanation",
    "details": [],
    "requestId": "req_01J..."
  }
}
```

### 6.1 Health & Diagnostics
| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | Public | Returns `{ status: "ok", dbConnected, uptimeSeconds, aiConfigured, timestamp }`. Polled by frontend `ServerWakeupBanner`. |

### 6.2 Authentication (`/api/auth`)
| Method | Endpoint | Auth | Rate Limit | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | 15 req / 15m | Validates name/email/password (`≥ 8` chars), hashes via `bcryptjs` (cost 12), issues access JWT + HTTP-only refresh cookie. |
| `POST` | `/api/auth/login` | Public | 15 req / 15m | Constant-time password verify, rotates refresh token hash, returns user + access token. |
| `POST` | `/api/auth/demo` | Public | 20 req / 15m | Creates an isolated, ephemeral sandboxed demo session pre-populated with all 4 starter templates (auto-expires after 24h via MongoDB TTL). |
| `POST` | `/api/auth/refresh` | Refresh Cookie | 30 req / 15m | Validates & rotates refresh token, returns fresh 15m access JWT. |
| `POST` | `/api/auth/logout` | Access JWT | Global | Clears `refreshTokenHash` in DB and expires HTTP-only cookie. |
| `GET` | `/api/auth/me` | Access JWT | Global | Returns current authenticated user profile. |

### 6.3 Boards & RBAC (`/api/boards`)
| Method | Endpoint | Access Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/boards` | Authenticated | Lists owned and shared boards (metadata projection: `title`, `roomId`, `owner`, `role`, `nodeCount`, `lastReviewScore`, `updatedAt`). |
| `POST` | `/api/boards` | Authenticated | Creates new board (blank or cloned from `templateId`). Enforces `MAX_BOARDS_PER_USER`. |
| `GET` | `/api/boards/:roomId` | Owner / Editor / Viewer / Public Read-Only | Returns full board (`nodes`, `edges`, `version`, `title`, `isPublicReadOnly`, `collaborators`) + caller's effective `role`. |
| `PUT` | `/api/boards/:roomId` | Owner / Editor | Saves `{ title, nodes, edges, expectedVersion }`. Uses atomic `findOneAndUpdate({ roomId, version: expectedVersion }, { $inc: { version: 1 }, ... })`. Returns `409 Conflict` with latest server snapshot on mismatch. |
| `DELETE` | `/api/boards/:roomId` | Owner only | Deletes board and cascades deletion of its `BoardSnapshot` and `Review` records. |
| `PATCH` | `/api/boards/:roomId/sharing` | Owner only | Toggles `isPublicReadOnly`, adds collaborator by email with role (`editor`/`viewer`), updates role, or removes collaborator. |
| `POST` | `/api/boards/:roomId/fork` | Authenticated (must have read access) | Forks a public or shared board into caller's own account with a fresh `roomId`. |

### 6.4 Board Snapshots (`/api/boards/:roomId/snapshots`)
| Method | Endpoint | Access Role | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/boards/:roomId/snapshots` | Owner / Editor / Viewer | Lists up to 10 snapshots (newest first). |
| `POST` | `/api/boards/:roomId/snapshots` | Owner / Editor | Saves current board `nodes`/`edges` under `label`; evicts oldest if count `> 10`. |
| `POST` | `/api/boards/:roomId/snapshots/:snapshotId/restore` | Owner / Editor | Replaces board `nodes`/`edges`, increments `version`, broadcasts `board-restored` to Socket room. |

### 6.5 AI Reviewer & Generator (`/api/ai`)
| Method | Endpoint | Access Role | Rate Limit | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/ai/review` | Owner / Editor | 10 req / hr (cache misses only) | Runs Static Linter → SHA-256 Cache Check → Prompt Guard → Gemini Structured JSON → Zod + ID Grounding Validator → Persists `Review` → Broadcasts `ai-review-completed`. Sets header `X-Cache: HIT \| MISS`. |
| `GET` | `/api/ai/reviews/:boardId` | Owner / Editor / Viewer | Global | Returns past AI reviews (newest first, up to 25) + score history array for sparkline. |
| `POST` | `/api/ai/generate` | Owner / Editor | 5 req / hr | Takes `{ roomId, prompt }` (max 500 chars), calls Gemini to generate a structured architecture graph, validates via Zod, runs Dagre coordinates on client/server, and returns `{ nodes, edges, rationale }`. |

---

## 7. Real-Time Collaboration Protocol (Socket.io)

### 7.1 Handshake & Room Authorization
1. Client passes access JWT via `io(API_URL, { auth: { token } })`.
2. `socketAuth.js` verifies JWT in `io.use(...)`; rejects unauthenticated sockets unless joining a verified `isPublicReadOnly` room in read-only mode (guest viewer tokenless read-only option).
3. Server attaches `socket.data.user = { id, name, color }` strictly from verified DB/JWT claims. Client-supplied user metadata is **never** trusted.
4. On `join-room`, server queries `Board` RBAC and assigns `socket.data.roomRoles[roomId] = 'owner' | 'editor' | 'viewer'`.

### 7.2 Socket Event Matrix
| Event | Direction | Required Role | Throttle / Validation | Payload Contract |
| :--- | :--- | :--- | :--- | :--- |
| `join-room` | C → S | Viewer+ | Zod `{ roomId }` | Joins room, emits `room-state` to caller & `room-users` to room |
| `leave-room` | C → S | Any | Zod `{ roomId }` | Cleans up presence/cursor & broadcasts `room-users` |
| `canvas-delta` | C ↔ S | Editor+ | Zod schema + ≤ 30 ops/sec/socket | `{ roomId, baseVersion, opType, payload }` (`node-move`, `node-upsert`, `node-delete`, `edge-upsert`, `edge-delete`, `batch-sync`) |
| `cursor-move` | C ↔ S | Viewer+ | ≤ 20 events/sec/socket | `{ roomId, x, y }` (server injects verified `userId`, `name`, `color`) |
| `selection-change` | C ↔ S | Viewer+ | ≤ 15 events/sec/socket | `{ roomId, selectedNodeIds }` |
| `viewport-sync` | C ↔ S | Viewer+ | ≤ 15 events/sec/socket | `{ roomId, x, y, zoom }` (consumed only by users following `senderId`) |
| `room-chat` | C ↔ S | Viewer+ | ≤ 5 msgs / 10sec; max 500 chars | `{ roomId, message, pinnedNodeId? }` (ephemeral, sanitized) |
| `ai-review-started` | S → Room | Server only | — | `{ triggeredBy, focusMode }` |
| `ai-review-completed` | S → Room | Server only | — | `{ review, cached }` |
| `board-restored` | S → Room | Server only | — | `{ version, nodes, edges, restoredBy }` |
| `room-error` | S → Client | Server only | — | `{ code, message }` |

### 7.3 Conflict Handling & Server-Debounced Persistence
- Each active room maintains a lightweight in-memory room state buffer (cleaned up when the last socket leaves).
- Incoming `canvas-delta` operations from authorized editors apply atomically to the room buffer, increment an in-memory sequence/revision, broadcast immediately to peers (`socket.to(roomId).emit(...)`), and schedule a **debounced MongoDB flush (2,500 ms)** so rapid node dragging writes once instead of flooding Atlas M0.
- If a client's `baseVersion` falls behind during a reconnect, the server sends a fresh `room-state` resync instead of silently overwriting peers' edits.

---

## 8. AI Architecture Review & Text-to-Architecture Pipeline

### 8.1 End-to-End Review Pipeline (`POST /api/ai/review`)
1. **Authorize & Validate:** Confirm `editor`/`owner` access and validate `{ boardId, nodes, edges, focusMode, customPrompt }` with Zod.
2. **Deterministic Pre-Analysis:** Run `@archboard/shared`'s `analyzeGraph(nodes, edges)` to compute exact graph metrics (counts, degrees, components, cycles) and deterministic `staticFindings` (`RULE-01`–`RULE-08`).
3. **SHA-256 Cache Lookup:** Compute `graphHash = sha256(canonicalize({ nodes, edges, focusMode, customPrompt }))`. If a matching `Review` exists for this `boardId`, return it immediately (`X-Cache: HIT`, **does not decrement AI rate-limit quota**).
4. **Prompt-Injection Isolation:** Wrap untrusted node labels, notes, and `customPrompt` in strict XML-style data boundaries (`<UNTRUSTED_DIAGRAM_DATA>...</UNTRUSTED_DIAGRAM_DATA>`) with explicit system instructions forbidding instruction override (full rules in [04 — Anti-Hallucination & Spec Compliance Protocol](./04-anti-hallucination-and-spec-compliance-protocol.md)).
5. **Gemini Structured JSON Call (`@google/genai`):**
   - Primary model: `gemini-2.5-flash` with `responseMimeType: "application/json"` and strict `responseSchema`.
   - Automatic Fallback 1 (on 429 / 503 / timeout): retry once with `gemini-2.5-flash-lite`.
   - Automatic Fallback 2 (if both fail or `GEMINI_API_KEY` absent): synthesize a deterministic structured report directly from `staticFindings` with `provider: "static-fallback"` so the UI remains 100% functional.
6. **Post-Generation Anti-Hallucination Verification:**
   - Parse & validate JSON against `AIReviewResponseSchema` (Zod).
   - Filter every `affectedNodeIds` and `affectedEdgeIds` against the exact set of submitted IDs; strip any hallucinated IDs.
   - Validate every operation inside `suggestedPatches` against `CanvasPatchSchema` (checking node types, non-colliding IDs, valid source/target endpoints).
7. **Persist & Broadcast:** Save `Review` (evicting oldest if `> 25`), update `Board.lastReviewScore`, and emit `ai-review-completed` to the Socket.io room.

### 8.2 Text-to-Architecture Pipeline (`POST /api/ai/generate`)
1. User enters a natural-language design prompt (e.g., *"Design a URL shortener for 10M DAU"*).
2. Prompt is sandboxed and sent to Gemini with a strict JSON schema restricting node `type` to `NODE_TYPES` and bounding output to `4–18` nodes and `3–30` edges.
3. Backend validates with Zod, strips invalid edges referencing missing node IDs, and returns clean `{ nodes, edges, rationale }`.
4. Client runs `@dagrejs/dagre` auto-layout, applies the diagram as an undoable canvas change, and syncs via `canvas-delta` (`batch-sync`).

---

## 9. Frontend UX & Developer-Polish Architecture

- **Zustand Store Separation:**
  - `useBoardStore` holds `nodes`, `edges`, `version`, `past[]` / `future[]` (max 40 undo states), `staticFindings` (derived on every structural edit), and `saveStatus`.
  - `useCollabStore` isolates high-frequency ephemeral state (`cursors`, `activeUsers`, `selections`, `followUserId`, `chatMessages`, `connectionStatus`) so cursor updates at 20 Hz **never** re-render the React Flow node list.
  - `useAIStore` manages `activeReview`, `reviewHistory`, `highlightedNodeIds`, `highlightedEdgeIds`, and `isReviewing`.
- **Render Cold-Start Resilience (`ServerWakeupBanner.jsx`):**
  - On app mount, fires `GET /api/health`. If no response arrives within `2000 ms`, displays a subtle non-blocking top banner (*"Waking up free-tier Render server (~20–40s on cold start)..."*) and automatically dismisses upon `200 OK`.
- **Multi-Format Exports (`exportBoard.js`):**
  - **PNG / SVG:** `html-to-image` targeting the React Flow viewport cleanly (hiding HUD controls).
  - **Mermaid.js:** Pure JS converter producing copyable `flowchart LR` / `flowchart TD` blocks with escaped labels.
  - **JSON:** Clean portable `{ schemaVersion: 1, title, nodes, edges }` (also re-importable!).
  - **Markdown RFC Report (`.md`):** Combines board title, Mermaid diagram block, static findings, latest AI score/issues, and boilerplate code into a ready-to-share Technical Design Document.

---

## 10. Environment Variables & Deployment Topology

### 10.1 `server/.env.example`
```env
NODE_ENV=development
PORT=5000
MONGO_URI=mongodb+srv://<user>:<pass>@<cluster>.mongodb.net/archboard?retryWrites=true&w=majority
JWT_ACCESS_SECRET=replace_with_64_char_random_hex
JWT_REFRESH_SECRET=replace_with_different_64_char_random_hex
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=7d
GEMINI_API_KEY=your_google_ai_studio_free_api_key
GEMINI_PRIMARY_MODEL=gemini-2.5-flash
GEMINI_FALLBACK_MODEL=gemini-2.5-flash-lite
CLIENT_URL=http://localhost:5173
COOKIE_SECURE=false
```

### 10.2 `client/.env.example`
```env
VITE_API_URL=http://localhost:5000
```

### 10.3 Free Deployment Commands
- **Vercel (Frontend — Free Hobby):**
  - Root Directory: `.` (repo root)
  - Install Command: `npm install`
  - Build Command: `npm run build --workspace=client`
  - Output Directory: `client/dist`
  - Env: `VITE_API_URL=https://<your-render-service>.onrender.com`
- **Render (Backend — Free Web Service):**
  - Root Directory: `.` (repo root)
  - Build Command: `npm install`
  - Start Command: `npm run start --workspace=server`
  - Health Check Path: `/api/health`
  - Env: `NODE_ENV=production`, `COOKIE_SECURE=true`, `CLIENT_URL=https://<your-app>.vercel.app`, `MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `GEMINI_API_KEY`
