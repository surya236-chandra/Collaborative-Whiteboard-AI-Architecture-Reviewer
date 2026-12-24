# ArchBoard AI — Collaborative System Design Whiteboard & AI Architecture Reviewer

> **100% Free-Tier Full-Stack Portfolio Project (\$0/month)** — Real-Time Collaborative System Architecture Canvas (`@xyflow/react` + `Socket.io`) + Deterministic Static Linter + Grounded Google Gemini 2.5 AI Reviewer + 1-Click Canvas Fix Patches.

---

## Core Engineering Highlights

- **Interactive Spatial Whiteboard (`/client`):** `@xyflow/react` v12 custom architecture nodes (`Client`, `Load Balancer`, `API Gateway`, `Server`, `Database`, `Redis Cache`, `Message Queue`, `External AI`, `Storage`, `Notes`, and resizable `Cloud VPC Zones`), animated SVG traffic edges, `Ctrl+K` Command Palette, 40-step Undo/Redo, `@dagrejs/dagre` Auto-Layout, and multi-format export (**PNG 2x, SVG, Mermaid.js, JSON import/export, Markdown RFC**).
- **Real-Time Multi-User Collaboration (`Socket.io`):** JWT handshake authentication (`socketAuth.js`), server-enforced Board RBAC (`owner` / `editor` / `viewer` / public read-only + Fork), granular `canvas-delta` sync with 2.5s debounced MongoDB flushes, live projected cursors, peer selection rings, click-an-avatar **Follow Mode**, and ephemeral **Room Chat** with pinned node jump links.
- **Dual-Layer Grounded AI Architecture Reviewer:**
  - **Layer 1 (Zero-Quota Static Linter — `@archboard/shared`):** Instant client & server detection of 8 anti-patterns (`RULE-01` Client→DB leak, `RULE-02` SPOF, `RULE-03` missing API Gateway, `RULE-04` uncached high-fan-in DB, `RULE-05` deep sync chains, `RULE-06` cycles, `RULE-07` orphans, `RULE-08` unlabeled nodes).
  - **Layer 2 (Google Gemini 2.5 Free Tier — `@google/genai`):** SHA-256 content-addressed response cache (`X-Cache: HIT`, 0 quota burned), prompt-injection tag isolation (`<UNTRUSTED_DIAGRAM_DATA>`), Zod + post-generation node/edge ID grounding filter (zero hallucinated references), deterministic `score <= 65` cap when Client→DB exposure exists, **1-click "Apply Fix" canvas patches**, **Text-to-Architecture ("Describe → Draw")**, and automatic 3-tier fallback (`gemini-2.5-flash` → `gemini-2.5-flash-lite` → deterministic static report).
- **Security Hardening & Automated Verification:** Short-lived JWT (15m) + rotating `HttpOnly` refresh cookie (7d) with replay revocation, NoSQL injection prevention, strict CORS allowlist, `100kb` payload caps, Atlas M0 storage bounds (≤ 150 nodes, FIFO 10 snapshots, FIFO 25 reviews, 25 boards/user), and isolated 24h **Demo Sandboxes** pre-seeded with 4 templates.

---

## 100% Free Tech Stack (\$0/Month)

| Layer | Technology | Free Hosting / Service Options |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite, Tailwind CSS, `@xyflow/react`, Zustand, `prism-react-renderer` | **Vercel Hobby** (Free) |
| **Backend** | Node.js 20, Express, Socket.io, Mongoose, `ioredis`, `nodemailer`, Zod, Pino | **Railway** (`railway.json`) or **Render Free Web Service** |
| **Database** | MongoDB Atlas M0 Sandbox (512 MB) | **MongoDB Atlas Free Forever** |
| **Short-Services Cache** | **Redis** (`ioredis`: 6-digit Email OTP TTLs, per-user hourly AI quotas, hot SHA-256 AI cache, JWT logout revocation) | **Upstash Redis Free (500k cmds/mo)** or **Railway Redis** (automatic in-memory TTL fallback locally) |
| **Email Auth (OTP)** | **Nodemailer** (6-digit Email Verification + Passwordless Email OTP Login) | **Gmail SMTP** (free App Password) or **Brevo Free** |
| **Admin Governance** | Role-based `/admin` Console & `/api/admin/*` (per-user custom quotas, verify/suspend/delete users, platform boards) | Pre-configured for **`suryachandra2362000@gmail.com`** (`ADMIN_EMAIL`) |
| **Gen AI** | `@google/genai` (`gemini-2.5-flash` / `gemini-2.5-flash-lite`) | **Google AI Studio Free Tier** |
| **CI / Tests** | Vitest, Supertest, `mongodb-memory-server`, `socket.io-client` | **GitHub Actions** (Free) |

---

## Engineering Specifications (`docs/`)

- [docs/README.md](./docs/README.md) — Documentation Hub
- [01 — Architecture](./docs/01-architecture.md)
- [02 — Security Rules & Test Cases](./docs/02-security-rules-and-test-cases.md)
- [03 — Graphical Architecture](./docs/03-graphical-architecture.md)
- [04 — Anti-Hallucination & Spec Compliance Protocol](./docs/04-anti-hallucination-and-spec-compliance-protocol.md)
- [05 — Memory Update & Recall](./docs/05-memory-update-and-recall.md)
- [06 — UI/UX Design System](./docs/06-ui-ux-design-system.md)

---

## Local Quickstart

### 1. Install All Workspaces
```bash
npm install
```

### 2A. Zero-Config Instant Local Mode (No Atlas Account Needed Yet)
Runs Express + Socket.io on `http://localhost:5000` backed by local in-memory MongoDB (`mongodb-memory-server`) and Vite on `http://localhost:5173`:
```bash
# Terminal 1
npm run dev:memory --workspace=server

# Terminal 2
npm run dev:client
```

### 2B. Full Mode with MongoDB Atlas M0 + Google Gemini Free API Key
1. Copy `server/.env.example` → `server/.env` and fill in `MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `GEMINI_API_KEY` (get a free key from Google AI Studio).
2. Copy `client/.env.example` → `client/.env`.
3. Run both servers:
```bash
npm run dev:server
npm run dev:client
```

### 3. Run All Automated Tests & Production Build
```bash
npm run test:shared
npm run test:server
npm run test:client
npm run build:client
```

---

## Free Cloud Deployment Guide (Vercel + Railway / Render + Atlas + Upstash Redis)

### 1. Database — MongoDB Atlas M0 (Free Forever)
1. Create a free M0 Sandbox cluster in MongoDB Atlas.
2. Create a database user and allowlist backend egress (`0.0.0.0/0` for dynamic cloud IPs).
3. Copy the SRV connection string into `MONGO_URI`.

### 2. Redis for Short-Lived Services (OTP, Quotas, Hot Cache)
- **Option A — Upstash Redis (100% Free Forever, 500k cmds/mo):** Create a free Redis database at Upstash and copy its `rediss://...` URL into `REDIS_URL`.
- **Option B — Railway Redis:** Add the Redis service inside your Railway project and reference `REDIS_URL=${{Redis.REDIS_URL}}`.

### 3. Backend — Option A: Railway (`railway.json` Included)
1. Push this repo to GitHub and create a new Railway project from your GitHub repo.
2. Railway automatically reads [`railway.json`](./railway.json) (`npm install` → `npm run start --workspace=server`, healthcheck `/api/health`).
3. Set Variables: `NODE_ENV=production`, `COOKIE_SECURE=true`, `MONGO_URI`, `REDIS_URL`, `ADMIN_EMAIL=suryachandra2362000@gmail.com`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASS`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `GEMINI_API_KEY`, `CLIENT_URL=https://<your-vercel-app>.vercel.app`.

### 3. Backend — Option B: Render Free Web Service (100% Free Forever, Zero Credit Card)
- **Root Directory:** `.` (repo root)
- **Build Command:** `npm install`
- **Start Command:** `npm run start --workspace=server`
- **Health Check Path:** `/api/health`
- **Environment Variables:** Same variables as Railway above (pair with free Upstash `REDIS_URL`).

### 4. Frontend — Vercel Hobby (Free Forever)
- **Root Directory:** `.` (repo root)
- **Install Command:** `npm install`
- **Build Command:** `npm run build --workspace=client`
- **Output Directory:** `client/dist`
- **Environment Variable:** `VITE_API_URL=https://<your-railway-or-render-url>`

### 5. Admin Login (`suryachandra2362000@gmail.com`)
- Register with `suryachandra2362000@gmail.com` **or** sign in via the **EMAIL OTP** tab on `/auth`—the backend automatically grants **`role: "admin"`** and unlocks the **`/admin`** User & Quota Management Console.
