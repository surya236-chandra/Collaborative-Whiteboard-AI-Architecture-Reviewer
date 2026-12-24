# 03 — Graphical Architecture: ArchBoard AI

> **Status:** Visual Architecture Reference (v1.0)  
> **Format:** GitHub- & Antigravity-native Mermaid Diagrams  
> **Navigation:** [Docs Index](./README.md) | [01 — Architecture](./01-architecture.md) | [02 — Security & Tests](./02-security-rules-and-test-cases.md) | [04 — Anti-Hallucination](./04-anti-hallucination-and-spec-compliance-protocol.md) | [05 — Memory](./05-memory-update-and-recall.md)

---

## 1. High-Level System Context & 100% Free Deployment Topology

```mermaid
flowchart TB
    subgraph Users["Browser Clients (Collaborators & Recruiters)"]
        U1["User A (Owner / Editor)"]
        U2["User B (Editor / Viewer)"]
        U3["Recruiter (Demo Sandbox / Public Link)"]
    end

    subgraph Vercel["Vercel Hobby (Free Frontend Hosting)"]
        SPA["React 18 + Vite SPA (@xyflow/react + Zustand)"]
        SLINT["Local Static Linter (@archboard/shared)"]
        EXP["Client Exporters (PNG / SVG / Mermaid / MD)"]
        SPA --- SLINT
        SPA --- EXP
    end

    subgraph Render["Render Free Web Service (Node.js + Express + Socket.io)"]
        GW["Helmet + CORS + Zod + Rate Limiter"]
        REST["REST API Controllers (Auth / Boards / Snapshots / AI)"]
        WS["Socket.io Server (JWT Handshake + Delta Sync + Presence)"]
        ANALYZER["Deterministic Graph Analyzer + SHA-256 Cache"]
        GUARD["Prompt Guard + Post-LLM Anti-Hallucination Validator"]

        GW --> REST
        REST --> ANALYZER
        ANALYZER --> GUARD
        REST -. "ai-review-* / board-restored" .-> WS
    end

    subgraph FreeCloud["Free Cloud Backends (Zero Credit Card)"]
        ATLAS["MongoDB Atlas M0 Free Cluster (512 MB)"]
        GEMINI["Google AI Studio Free Tier (gemini-2.5-flash / flash-lite)"]
    end

    subgraph CI["GitHub Actions (Free CI)"]
        GHA["Vitest + Supertest + mongodb-memory-server + Vite Build"]
    end

    U1 & U2 & U3 -- "HTTPS SPA Assets" --> SPA
    SPA -- "HTTPS REST + HttpOnly Cookie" --> GW
    SPA <-- "WSS Socket.io (JWT Auth)" --> WS
    REST <-- "Mongoose ODM" --> ATLAS
    WS -- "Debounced 2.5s Flush" --> ATLAS
    GUARD -- "@google/genai Structured JSON" --> GEMINI
```

---

## 2. Real-Time Multi-User Collaboration & Conflict Control Sequence

```mermaid
sequenceDiagram
    autonumber
    participant A as Client A (Owner)
    participant B as Client B (Editor)
    participant V as Client C (Viewer)
    participant S as Socket.io Server
    participant DB as MongoDB Atlas M0

    A->>S: Connect WSS (auth: { token: JWT_A })
    S->>S: socketAuth.js verifies JWT & loads socket.data.user
    A->>S: emit("join-room", { roomId })
    S->>DB: Query Board & resolve RBAC role ("owner")
    S-->>A: emit("room-state", { board, role: "owner", activeUsers })
    S-->>B: emit("room-users", updatedPresenceList)

    Note over A,B: Concurrent editing with granular deltas
    A->>S: emit("canvas-delta", { roomId, baseVersion: 4, opType: "node-move", payload })
    S->>S: Verify role in ["owner","editor"] + Zod schema + throttle check
    S->>S: Apply delta to in-memory room buffer (rev -> 5)
    S-->>B: broadcast("canvas-delta", { senderId: A, version: 5, opType, payload })
    S-->>V: broadcast("canvas-delta", { senderId: A, version: 5, opType, payload })

    Note over V,S: Unauthorized write attempt blocked
    V->>S: emit("canvas-delta", { roomId, opType: "node-delete", payload })
    S-->>V: emit("room-error", { code: "FORBIDDEN", message: "Read-only role" })

    Note over S,DB: Debounced auto-save prevents Atlas M0 write storms
    S->>S: 2,500 ms inactivity timer fires for roomId
    S->>DB: Atomic update Board (nodes, edges, version: 5)
```

---

## 3. Grounded AI Review Pipeline (Cache, Prompt Guard & Anti-Hallucination)

```mermaid
flowchart TD
    START["POST /api/ai/review"] --> AUTH["Verify JWT + Board Role (Owner/Editor)"]
    AUTH --> ZOD_IN["Zod Validate Payload (<= 150 nodes, <= 300 edges)"]
    ZOD_IN --> STATIC["Run Deterministic Static Linter (RULE-01..08)"]
    STATIC --> HASH["Compute SHA-256 graphHash (Canonical Graph + Focus + Prompt)"]
    HASH --> CACHE{"Matching Review in MongoDB?"}

    CACHE -- "Yes (X-Cache: HIT)" --> RETURN_HIT["Return Cached Review (0 AI Quota Used)"]
    CACHE -- "No (X-Cache: MISS)" --> RL["Check AI Rate Limiter (10/hr per user+IP)"]
    RL --> EMIT_START["Emit Socket ai-review-started"]
    EMIT_START --> GUARD["Prompt Guard: Sanitize & Wrap in UNTRUSTED_DIAGRAM_DATA"]
    GUARD --> GEM1["Call Gemini Primary (gemini-2.5-flash, JSON Schema)"]

    GEM1 -- "Success" --> POSTVAL
    GEM1 -- "429 / 503 / Timeout" --> GEM2["Call Gemini Fallback (gemini-2.5-flash-lite)"]
    GEM2 -- "Success" --> POSTVAL
    GEM2 -- "Unavailable" --> FALLBACK["Synthesize Static Fallback Report (provider: static-fallback)"]

    POSTVAL["Post-LLM Validator: Zod Check + Verify Node/Edge IDs Exist + Validate Patches"] --> SAVE["Save Review to MongoDB (FIFO Cap 25) + Update Board.lastReviewScore"]
    FALLBACK --> SAVE
    SAVE --> EMIT_DONE["Emit Socket ai-review-completed"]
    EMIT_DONE --> RETURN_MISS["Return 200 JSON (X-Cache: MISS)"]
```

---

## 4. Text-to-Architecture Generation Flow

```mermaid
sequenceDiagram
    autonumber
    participant U as User (BoardPage)
    participant API as Express (/api/ai/generate)
    participant PG as Prompt Guard & Gemini
    participant VAL as Graph Validator (Zod)
    participant DAG as Client Dagre Layout
    participant WS as Socket.io Room

    U->>API: POST /api/ai/generate { roomId, prompt }
    API->>API: Auth + RBAC (Editor+) + Rate Limit (5/hr)
    API->>PG: Sandboxed prompt + NODE_TYPES JSON Schema (4-18 nodes)
    PG-->>API: Raw JSON { nodes, edges, rationale }
    API->>VAL: Validate types, strip dangling edges & bad coords
    VAL-->>U: 200 OK { nodes, edges, rationale }
    U->>DAG: Compute clean LR/TB coordinates (@dagrejs/dagre)
    DAG-->>U: Positioned React Flow nodes & edges
    U->>U: Push previous state to Undo stack & apply new graph
    U->>WS: emit("canvas-delta", { opType: "batch-sync", payload })
    WS-->>U: Broadcast new architecture to all collaborators
```

---

## 5. MongoDB Entity-Relationship Diagram (Atlas M0 Bounded)

```mermaid
erDiagram
    USER {
        ObjectId _id PK
        string name
        string email UK
        string passwordHash
        string avatarColor
        boolean isDemo
        string refreshTokenHash
        date demoExpiresAt
        date createdAt
    }

    BOARD {
        ObjectId _id PK
        string roomId UK
        string title
        ObjectId owner FK
        array collaborators
        boolean isPublicReadOnly
        number version
        array nodes
        array edges
        number lastReviewScore
        date updatedAt
    }

    BOARD_SNAPSHOT {
        ObjectId _id PK
        ObjectId boardId FK
        string roomId
        string label
        number version
        ObjectId createdBy FK
        array nodes
        array edges
        date createdAt
    }

    REVIEW {
        ObjectId _id PK
        ObjectId boardId FK
        ObjectId requestedBy FK
        string graphHash
        string focusMode
        string provider
        number score
        string summary
        array staticFindings
        array issues
        array suggestedPatches
        object boilerplateCode
        date createdAt
    }

    USER ||--o{ BOARD : "owns (max 25)"
    USER }o--o{ BOARD : "collaborates (editor/viewer)"
    BOARD ||--o{ BOARD_SNAPSHOT : "snapshots (FIFO max 10)"
    BOARD ||--o{ REVIEW : "ai reviews (FIFO max 25)"
    USER ||--o{ BOARD_SNAPSHOT : "creates"
    USER ||--o{ REVIEW : "requests"
```

---

## 6. Frontend Component & Zustand Store Data Flow

```mermaid
flowchart LR
    subgraph Stores["Isolated Zustand Stores"]
        AUTH_S["useAuthStore (user, accessToken)"]
        BOARD_S["useBoardStore (nodes, edges, version, undo/redo, staticFindings)"]
        COLLAB_S["useCollabStore (cursors, users, selections, followId, chat)"]
        AI_S["useAIStore (activeReview, history, highlightedIds)"]
    end

    subgraph BoardUI["BoardPage UI Tree"]
        NAV["Navbar + ServerWakeupBanner + ShareModal"]
        PAL["NodePalette + CommandPalette (Ctrl+K)"]
        TOOL["CanvasToolbar (Undo/Redo, Dagre Layout, Linter Badge, Export)"]
        CANVAS["WhiteboardCanvas (@xyflow/react + CustomArchNode + CloudZoneNode)"]
        CUR["LiveCursors + CollaboratorBar (Follow Mode)"]
        SIDE["AISidebar (Score Sparkline, IssueCard + Apply Fix, BoilerplateViewer)"]
        MOD["GenerateDiagramModal + SnapshotDrawer + RoomChatDrawer"]
    end

    subgraph IO["Network Services"]
        AXIOS["api.js (Axios + Silent Refresh)"]
        SOCK["socket.js (Throttled Socket.io Client)"]
    end

    AUTH_S --> NAV
    AUTH_S --> AXIOS
    AUTH_S --> SOCK
    BOARD_S <--> CANVAS
    BOARD_S <--> TOOL
    BOARD_S <--> PAL
    COLLAB_S <--> CUR
    COLLAB_S <--> MOD
    AI_S <--> SIDE
    AI_S -. "highlightedIds & Apply Patch" .-> CANVAS
    CANVAS <--> SOCK
    SIDE <--> AXIOS
    TOOL <--> AXIOS
```

---

## 7. Security Defense-in-Depth Request Lifecycle

```mermaid
flowchart LR
    REQ["Incoming HTTP / WSS Request"] --> L1["Layer 1: Helmet Headers + Strict CORS Allowlist"]
    L1 --> L2["Layer 2: Request ID + 100kb Body Cap + Rate Limiter"]
    L2 --> L3["Layer 3: JWT Auth / Socket Handshake Auth"]
    L3 --> L4["Layer 4: Server-Side Board RBAC (Owner / Editor / Viewer)"]
    L4 --> L5["Layer 5: Shared Zod Schema Validation + NoSQL Key Guard"]
    L5 --> L6["Layer 6: Prompt-Injection Delimiter Isolation (AI Routes)"]
    L6 --> L7["Layer 7: Post-LLM Grounding Validator + Atlas M0 Storage Caps"]
    L7 --> RES["Normalized JSON Response / Scoped Room Broadcast"]
```
