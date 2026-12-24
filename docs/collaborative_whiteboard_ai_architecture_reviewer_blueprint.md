# Project Specification: ArchBoard AI — Collaborative Whiteboard & AI Architecture Reviewer

> **Instructions for AI Coding Agent (Antigravity):**
> Build this full-stack MERN + Real-Time + Gen AI web application step by step. Strictly use free-tier services and libraries (no paid subscriptions, no credit-card-gated APIs). Follow the folder structure, schemas, API contracts, and UI/UX requirements below.

---

## 1. Project Overview
**ArchBoard AI** is a real-time collaborative system design whiteboard where developers can draw architecture diagrams (nodes, databases, APIs, queues, clients, and connections) together in live rooms, and click **"Review with AI"** to get an instant, structured engineering critique, bottleneck analysis, security checks, and starter code/schema boilerplate generated from their diagram.

### Core Value Proposition (Resume Highlights)
- **Frontend (React):** Interactive node-based diagramming canvas (`@xyflow/react`), live multi-user cursors, dark/light theme, export to PNG/JSON, and a collapsible AI Review sidebar with streaming/structured feedback.
- **Backend (Node.js + Express + Socket.io):** Real-time room syncing, JWT authentication, MongoDB board persistence, rate limiting to protect free AI quotas, and clean REST + WebSocket architecture.
- **Gen AI (100% Free Tier):** Uses **Google Gemini API (Free Tier via Google AI Studio)** to analyze both the structured diagram JSON (nodes + edges) and optional canvas snapshot, returning strict JSON feedback (architecture score, bottlenecks, security risks, scalability tips, and boilerplate code).

---

## 2. 100% Free Tech Stack

### Frontend (`/client`)
- **Framework:** React 18+ (Vite)
- **Styling:** Tailwind CSS + `lucide-react` icons
- **Whiteboard / Canvas:** `@xyflow/react` (React Flow) for custom architecture nodes (Client, Server, Database, Cache, Queue, Load Balancer, Microservice, Text Note) + draggable edges
- **Real-Time Client:** `socket.io-client`
- **State Management:** Zustand (lightweight, ideal for React Flow + Socket sync)
- **HTTP Client:** Axios
- **Code Highlighting:** `react-syntax-highlighter` or `prismjs` (for AI-generated boilerplate)
- **Hosting:** Vercel (Free Hobby Tier)

### Backend (`/server`)
- **Runtime & Framework:** Node.js + Express.js
- **Database:** MongoDB Atlas (Free M0 Sandbox Cluster) + Mongoose
- **Real-Time Server:** `socket.io`
- **Authentication:** `bcryptjs` + `jsonwebtoken` (JWT in HTTP-only cookie or Authorization header) + One-Click **Demo Guest Login**
- **AI SDK:** `@google/genai` (Google Gemini API — Free Tier, e.g., `gemini-2.5-flash` or latest free Flash model)
- **Security & Rate Limiting:** `express-rate-limit`, `helmet`, `cors`, `dotenv`
- **Hosting:** Render (Free Web Service)

---

## 3. System Architecture & Data Flow

1. **Authentication:** Users can register/login with email & password, or click **"Try Demo Account"** for instant access.
2. **Board & Room Management:** Users create a new board or join via a shareable `roomId` URL (`/board/:roomId`).
3. **Real-Time Sync (Socket.io):**
   - Joining a room emits `join-room` with `{ roomId, user }`.
   - Moving/adding/deleting nodes or edges emits `canvas-change` (debounced/throttled) to other users in the same room.
   - Moving the mouse emits `cursor-move` to render live colored cursors with usernames.
   - Auto-save persists the latest `nodes` and `edges` to MongoDB every few seconds or on manual "Save".
4. **AI Architecture Review Pipeline:**
   - User clicks **"Review with AI"** (and optionally selects a focus: *General Review*, *Scalability*, *Security*, or *Generate Boilerplate*).
   - Frontend sends `{ boardId, nodes, edges, focusMode, customPrompt }` to `POST /api/ai/review`.
   - Backend validates rate limits (e.g., max 10 AI reviews/hour per user/IP), converts the graph into a clean semantic prompt, and calls the Gemini API with **Structured JSON Output**.
   - Backend saves the review in MongoDB (`Review` history) and returns the structured JSON to the frontend.
   - Frontend displays the score, categorized issues, and copyable starter code in the right-hand AI sidebar.

---

## 4. Folder Structure

```text
archboard-ai/
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── canvas/
│   │   │   │   ├── WhiteboardCanvas.jsx
│   │   │   │   ├── CustomArchNode.jsx
│   │   │   │   ├── NodePalette.jsx
│   │   │   │   └── LiveCursors.jsx
│   │   │   ├── ai/
│   │   │   │   ├── AISidebar.jsx
│   │   │   │   ├── ReviewScoreCard.jsx
│   │   │   │   └── BoilerplateViewer.jsx
│   │   │   ├── layout/
│   │   │   │   ├── Navbar.jsx
│   │   │   │   └── ServerWakeupBanner.jsx
│   │   │   └── auth/
│   │   │       └── ProtectedRoute.jsx
│   │   ├── pages/
│   │   │   ├── LandingPage.jsx
│   │   │   ├── AuthPage.jsx
│   │   │   ├── DashboardPage.jsx
│   │   │   └── BoardPage.jsx
│   │   ├── store/
│   │   │   ├── useAuthStore.js
│   │   │   └── useBoardStore.js
│   │   ├── services/
│   │   │   ├── api.js
│   │   │   └── socket.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js
│   │   ├── models/
│   │   │   ├── User.js
│   │   │   ├── Board.js
│   │   │   └── Review.js
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js
│   │   │   └── rateLimiter.js
│   │   ├── controllers/
│   │   │   ├── authController.js
│   │   │   ├── boardController.js
│   │   │   └── aiController.js
│   │   ├── routes/
│   │   │   ├── authRoutes.js
│   │   │   ├── boardRoutes.js
│   │   │   └── aiRoutes.js
│   │   ├── sockets/
│   │   │   └── boardSocket.js
│   │   ├── services/
│   │   │   └── geminiService.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
│
└── README.md
```

---

## 5. MongoDB Schemas (Mongoose)

### `User.js`
```js
{
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  passwordHash: { type: String, required: true },
  isDemo: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
}
```

### `Board.js`
```js
{
  title: { type: String, required: true, default: "Untitled Architecture" },
  roomId: { type: String, required: true, unique: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  collaborators: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  nodes: { type: Array, default: [] }, // React Flow nodes
  edges: { type: Array, default: [] }, // React Flow edges
  updatedAt: { type: Date, default: Date.now }
}
```

### `Review.js`
```js
{
  boardId: { type: mongoose.Schema.Types.ObjectId, ref: "Board", required: true },
  requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  focusMode: { type: String, enum: ["general", "scalability", "security", "boilerplate"], default: "general" },
  score: { type: Number, min: 0, max: 100 },
  summary: { type: String },
  strengths: [{ type: String }],
  issues: [
    {
      severity: { type: String, enum: ["high", "medium", "low"] },
      title: String,
      description: String,
      recommendation: String
    }
  ],
  boilerplateCode: {
    language: String,
    filename: String,
    code: String
  },
  createdAt: { type: Date, default: Date.now }
}
```

---

## 6. REST API & Socket.io Contracts

### REST Endpoints
- `POST /api/auth/register` — Create account
- `POST /api/auth/login` — Login & return JWT
- `POST /api/auth/demo` — Instant login to a pre-seeded demo account (with 1–2 sample architecture boards already created)
- `GET /api/boards` — List all boards owned by or shared with the user
- `POST /api/boards` — Create a new board (generates unique `roomId`)
- `GET /api/boards/:roomId` — Fetch board data (`nodes`, `edges`, `title`)
- `PUT /api/boards/:roomId` — Save board state (`nodes`, `edges`, `title`)
- `DELETE /api/boards/:roomId` — Delete board (owner only)
- `POST /api/ai/review` — Run AI Architecture Review (rate-limited)
- `GET /api/ai/reviews/:boardId` — Fetch past AI reviews for a board
- `GET /api/health` — Health check endpoint (used by frontend to detect Render free-tier cold starts)

### Socket.io Events
- `join-room` `{ roomId, user: { id, name, color } }`
- `room-users` (server → room) — Broadcasts active users in the room
- `canvas-change` `{ roomId, nodes, edges }` — Syncs diagram updates to other clients
- `cursor-move` `{ roomId, userId, name, color, x, y }` — Broadcasts live cursor position
- `ai-review-started` / `ai-review-completed` — Notifies collaborators when a review is running or ready

---

## 7. Gen AI Prompt & Structured Output Contract (`geminiService.js`)

Use the official `@google/genai` SDK with `responseMimeType: "application/json"` so the frontend never crashes from malformed markdown.

### System Prompt Guidelines
- Role: Principal Software Architect & Distributed Systems Reviewer.
- Input: A serialized JSON representation of the user's architecture graph (node types, labels, metadata, and directed edges showing data flow) + `focusMode`.
- Output JSON Schema:
```json
{
  "score": 82,
  "summary": "Solid 3-tier web architecture with Redis caching, but missing a load balancer and message queue for async jobs.",
  "strengths": [
    "Clear separation between API layer and database",
    "Caching layer reduces read latency"
  ],
  "issues": [
    {
      "severity": "high",
      "title": "Single Point of Failure at API Server",
      "description": "All client traffic hits a single Node.js instance directly.",
      "recommendation": "Add a Load Balancer (e.g., Nginx/Cloudflare) in front of horizontally scaled API replicas."
    }
  ],
  "boilerplateCode": {
    "language": "javascript",
    "filename": "architecture-starter.js",
    "code": "// Express + Redis starter snippet matching the drawn diagram..."
  }
}
```

---

## 8. UI/UX & Free-Tier Polish Requirements

1. **Pre-Built Architecture Node Palette (Left Sidebar):**
   - Drag-and-drop or click-to-add nodes: `Client / Browser`, `API Gateway`, `Node.js Server`, `Database (SQL/NoSQL)`, `Redis Cache`, `Message Queue`, `External AI / API`, `Load Balancer`.
   - Double-click any node to edit its label and notes.
2. **Pre-Loaded Templates:**
   - Include 2 one-click starter templates (*"MERN + Redis E-Commerce"* and *"RAG AI Pipeline"*) so recruiters can test the AI Reviewer in 5 seconds without drawing from scratch.
3. **Render Cold-Start UX:**
   - On initial load, ping `/api/health`. If it takes >2 seconds, show a subtle non-blocking banner: *"Waking up free-tier backend server (~20s)..."*
4. **Shareable Room Link:**
   - One-click **"Copy Invite Link"** button in the top navbar.

---

## 9. Environment Variables

### `server/.env.example`
```env
PORT=5000
MONGO_URI=your_mongodb_atlas_free_uri
JWT_SECRET=your_super_secret_jwt_key
GEMINI_API_KEY=your_google_ai_studio_free_api_key
CLIENT_URL=http://localhost:5173
```

### `client/.env.example`
```env
VITE_API_URL=http://localhost:5000
```

---

## 10. Step-by-Step Build Plan for Antigravity

Execute the build in these exact phases and verify each phase works before moving to the next:

- **Phase 1: Project Setup & Auth**
  - Initialize `/server` (Express, Mongoose, CORS, Helmet) and `/client` (Vite, React, Tailwind).
  - Implement `User` model, JWT auth routes, and one-click **Demo Account** login.
- **Phase 2: Interactive Whiteboard (React Flow)**
  - Build `DashboardPage` (list/create/delete boards) and `BoardPage`.
  - Implement `WhiteboardCanvas` with custom architecture nodes, drag-and-drop `NodePalette`, editable labels, and MongoDB save/load.
  - Add 2 one-click starter architecture templates.
- **Phase 3: Real-Time Collaboration (Socket.io)**
  - Attach Socket.io to the Express HTTP server.
  - Sync `nodes`, `edges`, active user avatars, and `LiveCursors` across multiple browser tabs in the same `roomId`.
- **Phase 4: AI Architecture Reviewer (Gemini Free Tier)**
  - Build `geminiService.js` with structured JSON output and `rateLimiter.js` (10 req/hr).
  - Build `AISidebar.jsx` with focus mode selector, score badge, severity-colored issue cards, and copyable boilerplate code viewer.
- **Phase 5: Polish & Deployment Prep**
  - Add `ServerWakeupBanner`, responsive layout polish, and a clean `README.md` with setup instructions for Vercel + Render + MongoDB Atlas.