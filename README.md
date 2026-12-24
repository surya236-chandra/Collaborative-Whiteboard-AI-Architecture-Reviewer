# ArchBoard AI — Real-Time Collaborative System Design Whiteboard & AI Architecture Reviewer

[![ArchBoard AI CI](https://github.com/surya236-chandra/Collaborative-Whiteboard-AI-Architecture-Reviewer/actions/workflows/ci.yml/badge.svg)](https://github.com/surya236-chandra/Collaborative-Whiteboard-AI-Architecture-Reviewer/actions/workflows/ci.yml)

> **Live Production App:** https://archboard-ai-theta.vercel.app  
> **Live Interactive OpenAPI 3.1 Docs:** https://archboard-api-production.up.railway.app/api/docs  
> **Live Health Probe:** https://archboard-api-production.up.railway.app/api/health  
> **Operating Cost:** **\$0/month** (Vercel Hobby + Railway Express & Redis + MongoDB Atlas Free M0 + Google Gemini 3.5 Free Tier + Gmail SMTP via Vercel HTTPS Relay)

---

## Core Engineering Highlights

### Frontend Spatial Studio (`client/`)
- **Interactive System Architecture Canvas (`@xyflow/react` v12):** 11 semantic node tiers (`Client`, `Load Balancer`, `API Gateway`, `Server`, `Database`, `Redis Cache`, `Message Queue`, `External AI`, `Object Storage`, `Notes`, resizable `Cloud VPC Zones`), animated SVG traffic edges, Dagre Auto-Layout, 40-step Undo/Redo, MiniMap, Snap-to-Grid toggle, and `Ctrl+K` Command Palette.
- **Effortless Authoring UX & Power Tools:** Context-aware floating **`NodeToolbar`** (1-click **`+ Connect Next`** tier wiring & 1-click **Chaos Test**), right-click **`CanvasContextMenu`** (drop component at cursor, LR/TB auto-layout), **Multi-Select Alignment Bar** (align/distribute + 1-click **Wrap in Cloud VPC Zone**), live **`SelectionInspector`**, **Visual Snapshot Diff** mode, palette search, blank-canvas Quick-Start guide, and `?` shortcuts cheatsheet.
- **Live Traffic Flow & Chaos Engineering Simulators:** Client-side multi-hop BFS request traffic simulator AND **Failure Blast-Radius Chaos Simulator** (kill any component to visualize cascade outage % vs redundant failover paths, 0 AI quota used).
- **Interactive Scale, Latency & Cloud Cost Estimator:** Adjust target DAU (`1K → 5M`) to calculate live peak RPS, estimated critical-path p50/p95 latency, \$0 Free-Tier vs Managed AWS cost breakdown, and scale bottlenecks.
- **1-Click Multi-Format & Infrastructure-as-Code (IaC) Export:** Export **PNG (2x)**, **SVG**, **Mermaid.js**, **Markdown RFC**, **JSON import/export**, runnable **`docker-compose.yml`**, and starter **Terraform HCL (`main.tf`)**.
- **Performance & Resilience:** Route-level `React.lazy` + `Suspense` code splitting, branded React `ErrorBoundary`, decoupled Zustand stores (`useBoardStore` vs 20 Hz `useCollabStore`), and WCAG-audited **Abyssal Atlas (Dark)** / **Atelier Parchment (Light)** themes.

### Backend, Real-Time & SRE Architecture (`server/` + `shared/` + `api/`)
- **Horizontally Scalable Real-Time Collaboration (`Socket.io` + Redis Pub/Sub):** JWT handshake authentication (`socketAuth.js`), server-enforced Board RBAC (`owner`/`editor`/`viewer`/public fork), `@socket.io/redis-adapter` horizontal Pub/Sub, granular `canvas-delta` sync with atomic `expectedVersion` (`409 CONFLICT`), 2.5s debounced MongoDB flushes, live projected cursors, Follow Mode, and pinned Room Chat.
- **Dual-Layer Grounded AI Reviewer (`@google/genai` + `@archboard/shared`):**
  - **Layer 1 (Zero-Quota Static Linter):** Instant detection of 8 anti-patterns (`RULE-01` Client→DB leak, `RULE-02` SPOF, `RULE-03` missing API Gateway, `RULE-04` uncached high-fan-in DB, `RULE-05` deep chains, `RULE-06` cycles, `RULE-07` orphans, `RULE-08` unlabeled nodes).
  - **Layer 2 (Google Gemini 3.5 Free Tier — Full AI Studio):** 2-tier SHA-256 content-addressed cache (Railway Redis 1h + MongoDB, `X-Cache: HIT`), prompt-injection tag isolation (`<UNTRUSTED_DIAGRAM_DATA>`), defensive LLM payload normalization + post-generation node/edge ID grounding, deterministic `score <= 65` ceiling on Client→DB exposure, **1-click Apply Fix patches**, **Text-to-Architecture**, **Canvas-Aware AI Co-Pilot (`POST /api/ai/copilot`)** with executable patches, **FAANG Mock System Design Interviewer (`POST /api/ai/interview/start` & `/grade`)** with Hire Signal rubric grading, and automatic 3-tier fallback (`gemini-3.5-flash-lite` → `gemini-3-flash-preview` → `static-fallback`).
- **Security, Redis Governance & Email OTP:** 15m Access JWT + rotating 7d `HttpOnly` Refresh Cookie with replay-reuse revocation, Redis distributed rate limiting, Redis JWT logout blacklist (`revoked:jti:*`), 6-digit Redis TTL Email OTP delivered over HTTPS via an authenticated **Vercel Serverless Email Relay** ([api/send-email.mjs](./api/send-email.mjs)) bypassing Railway's Free-plan SMTP port block, and isolated 24h TTL Demo Sandboxes.
- **SRE Observability & Admin Console (`/admin`):** Live HTTP p50/p95 latency, error rate, AI cache hit ratio, active WebSocket rooms, heap memory, Prometheus text exposition (`GET /api/metrics`), Kubernetes-style `/api/health/live` & `/api/health/ready` probes, **30-day TTL immutable Audit Trail** (`AuditLog`), and interactive OpenAPI 3.1 docs (`GET /api/docs`).

---

## 100% Free-Tier Cloud Topology (\$0/Month)

| Layer | Technology | Live Production Hosting |
| :--- | :--- | :--- |
| **Frontend + Email Relay** | React 18, Vite, Tailwind CSS, `@xyflow/react`, Zustand, Vercel Node 22 Function | **Vercel Hobby** (`archboard-ai-theta.vercel.app`) |
| **Backend + WebSockets** | Node.js, Express 4, Compression, Socket.io + Redis Pub/Sub, Zod, Pino | **Railway** (`archboard-api-production.up.railway.app`) |
| **Database** | MongoDB Atlas M0 Sandbox (512 MB, bounded caps + TTL indexes) | **MongoDB Atlas Free Forever** |
| **Short-Lived Services** | **Redis 8.2** (`ioredis` IPv6 dual-stack: OTP TTL, quotas, rate limits, hot cache, JWT revocation, WS Pub/Sub) | **Railway Redis** (automatic memory fallback locally) |
| **Email Auth (OTP)** | Nodemailer over authenticated Vercel HTTPS Relay → `smtp.gmail.com:465` | **Gmail Free App Password** |
| **Generative AI** | `@google/genai` (`gemini-3.5-flash-lite` / `gemini-3-flash-preview`) | **Google AI Studio Free Tier** |
| **CI / Automated Tests** | Vitest, Supertest, `mongodb-memory-server`, `socket.io-client` | **GitHub Actions** (Free) |

---

## Engineering Specifications (`docs/`)

- [docs/README.md](./docs/README.md) — Documentation Hub
- [01 — Architecture](./docs/01-architecture.md)
- [02 — Security Rules & Test Cases](./docs/02-security-rules-and-test-cases.md)
- [03 — Graphical Architecture](./docs/03-graphical-architecture.md)
- [04 — Anti-Hallucination & Spec Compliance Protocol](./docs/04-anti-hallucination-and-spec-compliance-protocol.md)
- [05 — Memory Update & Recall](./docs/05-memory-update-and-recall.md)
- [06 — UI/UX Design System](./docs/06-ui-ux-design-system.md)
- [07 — Resume Showcase & Deployment Checklist](./docs/07-resume-and-deployment-checklist.md)

---

## Local Quickstart

```bash
# 1. Install all npm workspaces (shared, server, client)
npm install

# 2. Zero-config local dev (uses in-memory MongoDB + in-memory Redis fallback)
npm run dev:memory --workspace=server
npm run dev:client

# 3. Run full automated test suites & production client build
npm run test:shared
npm run test:server
npm run test:client
npm run build:client
```
