# 05 — Memory Update & Recall: ArchBoard AI

> **Status:** Active Project Memory Ledger (Last Updated: 2026-12-24)  
> **Purpose:** Single persistent engineering memory across sessions — preserves decisions, phase progress, free-tier operational limits, and known pitfalls without losing context.  
> **Navigation:** [Docs Index](./README.md) | [01 — Architecture](./01-architecture.md) | [02 — Security & Tests](./02-security-rules-and-test-cases.md) | [03 — Graphical Architecture](./03-graphical-architecture.md) | [04 — Anti-Hallucination](./04-anti-hallucination-and-spec-compliance-protocol.md)

---

## 1. Session Startup Recall Protocol

At the start of **every new coding session**, perform this 60-second recall sequence before editing any file:
1. Read `docs/05-memory-update-and-recall.md` (this file) to check the active phase, recent ADRs, and open blockers.
2. Check the target contracts in `docs/01-architecture.md` and relevant `SEC-*` / `TC-*` rules in `docs/02-security-rules-and-test-cases.md` for the phase being implemented.
3. Verify workspace state (`git status` / directory listing / existing `package.json`) so actions are grounded in actual files on disk (`DEV-01`).
4. Confirm zero paid services or undocumented env vars are planned (`DEV-03`, `DEV-05`).

---

## 2. Live Project Phase Ledger

| Phase | Scope | Status | Gate / Verification Criteria |
| :--- | :--- | :---: | :--- |
| **Phase 0** | Blueprint review, 100% free scope expansion, & Engineering Spec Docs (`docs/01`–`05` + `docs/README.md`) | **DONE** | All 6 docs created, cross-linked, schema-aligned, and verified |
| **Phase 1** | Monorepo setup (`shared`, `client`, `server`), Zod schemas, MongoDB models, JWT Auth + Refresh Rotation, Isolated Demo Sandbox, Board RBAC, Helmet/CORS/Rate Limiters, `/api/health` | **DONE** | 22/22 tests passed (`shared` 5/5, `server` 16/16, `client` 1/1) + Vite build green (`3.00s`) |
| **Phase 2** | Interactive Whiteboard (`@xyflow/react`), Custom Arch Nodes + Cloud Zones, Palette, `Ctrl+K` Command Palette, Undo/Redo, Dagre Auto-Layout, 4 Starter Templates, Multi-Format Export (PNG/SVG/Mermaid/JSON/MD), Shared Static Linter (`RULE-01`–`08`) | **DONE** | `shared` 5/5 + `client` 3/3 (`TC-SYNC-03`) + Vite build green (`6.20s`); unified Abyssal Atlas / Parchment theme across all pages |
| **Phase 3** | Real-Time Collaboration (`socket.io` JWT handshake, granular `canvas-delta` sync, `board.version` optimistic locking, live cursors, selection rings, Follow Mode, ephemeral room chat, 2.5s debounced autosave, Board Snapshots) | **DONE** | 27/27 tests passed (`shared` 5/5, `server` 19/19 incl. `TC-WS-01..06`, `client` 3/3) + Vite build green (`13.20s`) |
| **Phase 4** | AI Architecture Reviewer & Text-to-Architecture (`@google/genai`, SHA-256 cache, `promptGuardService`, `reviewValidatorService`, model + static fallbacks, clickable node highlight, 1-click "Apply Fix" patches, Score Sparkline, Generate Diagram modal) | **DONE** | 33/33 tests passed (`ai-pipeline.test.js` 5/5, `patchApplier.test.js` 1/1; `TC-AI-01..07`, `TC-RATE-02..04`, `TC-SYNC-04`, `TC-M0-02` green) |
| **Phase 5** | Polish, `ServerWakeupBanner`, full CI (`.github/workflows/ci.yml`), production deployment guides (Vercel + Render + MongoDB Atlas + Google AI Studio), root `README.md` | **DONE** | Code-split Vite production build (`2.92s`, 0 chunk warnings), GitHub Actions CI workflow & flagship `README.md` verified |

---

## 3. Architectural Decision Records (ADR Log)

| ADR ID | Decision | Rationale & Free-Tier Trade-Off | Date |
| :--- | :--- | :--- | :--- |
| `ADR-001` | **npm Workspaces (`shared`, `client`, `server`)** | Shares `@archboard/shared` (Zod schemas, `NODE_TYPES`, `graphAnalyzer`, `mermaidExporter`, starter templates) cleanly with zero code drift. Vercel and Render both deploy from repo root `.` using `--workspace=client` / `--workspace=server`. | 2026-12-24 |
| `ADR-002` | **React Flow v12 (`@xyflow/react`) + `@dagrejs/dagre`** | Best-in-class MIT-licensed node graph library with native parent-group nodes (`zone`), handles, MiniMap, and `fitView`. Dagre provides free instant auto-layout for both manual diagrams and AI-generated graphs. | 2026-12-24 |
| `ADR-003` | **Granular Socket.io Deltas + `board.version` + 2.5s Debounced Flush** | Replaces naive full-array overwrites so concurrent edits don't flicker or overwrite peers. Debouncing writes on the server protects MongoDB Atlas M0 free tier from write storms during fast dragging. | 2026-12-24 |
| `ADR-004` | **Dual-Layer Review: Deterministic Static Linter + Grounded Gemini Free Tier** | Static rules (`RULE-01`–`08`) give instant live toolbar feedback at 0 API cost, ground Gemini against hallucinations, cap injected scores (e.g., direct Client→DB), and act as an automatic fallback if free AI quotas are hit. | 2026-12-24 |
| `ADR-005` | **SHA-256 Content-Addressed AI Cache in MongoDB** | Hashing canonical `{ nodes, edges, focusMode, customPrompt }` avoids calling Gemini on identical graphs (`X-Cache: HIT`), stretching Google AI Studio's free RPM/RPD dramatically with zero extra Redis hosting required. | 2026-12-24 |
| `ADR-006` | **Short-Lived Access JWT (15m) + Rotating `HttpOnly` Refresh Cookie (7d) + Socket Handshake Auth** | Stronger security posture than storing permanent JWTs in `localStorage`; replay detection revokes stolen refresh tokens; Socket.io `io.use` prevents identity spoofing in rooms. | 2026-12-24 |
| `ADR-007` | **Isolated TTL Demo Sandboxes (`demoExpiresAt: +24h`)** | Rather than one shared demo user that visitors can vandalize, each "Try Demo Account" click gets a clean sandboxed account pre-seeded with 4 templates and auto-cleaned after 24 hours to preserve Atlas M0 storage. | 2026-12-24 |
| `ADR-008` | **Hard Atlas M0 Storage Caps (150 nodes, 10 snapshots, 25 reviews, 25 boards/user)** | Prevents both accidental and malicious storage exhaustion on MongoDB Atlas's free 512 MB M0 tier via FIFO eviction and strict Zod caps. | 2026-12-24 |
| `ADR-009` | **Vitest + Supertest + `mongodb-memory-server` + GitHub Actions** | Runs all 41 security, RBAC, WebSocket, and AI-pipeline tests completely offline/free with zero Atlas usage and fast CI feedback. | 2026-12-24 |
| `ADR-010` | **"Living Blueprint Atelier" UI/UX Design System (`docs/06`)** | User-approved Pinterest-inspired aesthetic blending editorial serif display (`Instrument Serif`), geometric sans (`Plus Jakarta Sans`), monospace telemetry (`JetBrains Mono`), interactive Canvas2D particle mesh, hairline architectural crosshairs, frosted glass docks, and animated SVG data-flow edges — 100% free CSS/SVG/Canvas2D. | 2026-12-24 |
| `ADR-011` | **Redis Short-Services (`ioredis`), Email OTP Auth (`nodemailer`), Per-User Quotas & Admin Console (`suryachandra2362000@gmail.com`) + Railway/Vercel Config** | Uses Redis (Upstash Free / Railway Redis w/ seamless in-memory TTL fallback) for 6-digit Email OTPs (10m TTL), per-user hourly AI quotas (`quota:review:*`, `quota:generate:*`), hot SHA-256 AI review cache (1h TTL), and JWT logout revocation (`revoked:jti:*`). Adds `/api/admin/*` + `/admin` UI for per-user quota/status governance and `railway.json` alongside Render & Vercel. | 2026-12-24 |

---

## 4. Free-Tier Operational Constraints Tracker

| Service | Free Limit | Built-In Safety Guard |
| :--- | :--- | :--- |
| **MongoDB Atlas M0** | 512 MB disk, 500 connections | `100kb` HTTP body limit; ≤ 150 nodes; FIFO cap 10 snapshots & 25 reviews/board; 24h TTL on demo users; debounced 2.5s socket DB flushes |
| **Render Free Web Service** | 512 MB RAM, sleeps after 15 min idle, ~20–40s cold start | In-memory room buffer cleaned immediately when room empties; `ServerWakeupBanner` pings `/api/health` on load; `trust proxy: 1` enabled |
| **Google AI Studio (Gemini)** | Free RPM/RPD limits per project | SHA-256 cache (`X-Cache: HIT`), 10/hr review & 5/hr generate limiters, `gemini-2.5-flash` → `gemini-2.5-flash-lite` → `static-fallback` chain |
| **Vercel Hobby** | 100 GB/mo bandwidth, static SPA | Vite code-splitting; `client/vercel.json` SPA rewrites; client-side PNG/SVG/Mermaid export |

---

## 5. Known Pitfalls & Pre-Seeded Engineering Lessons

| ID | Pitfall / Risk | Preventive Implementation Pattern |
| :--- | :--- | :--- |
| `PIT-01` | **Cross-Site Cookie Blocking (Vercel ↔ Render)** | In production (`COOKIE_SECURE=true`), refresh cookies must set `httpOnly: true`, `secure: true`, `sameSite: "none"`; in local HTTP dev (`COOKIE_SECURE=false`), use `sameSite: "lax"` and `secure: false`. Also support Bearer access token for all standard API calls. |
| `PIT-02` | **React Flow Re-Render Lag on 20 Hz Live Cursors** | Keep `cursors` and `selections` in a separate Zustand store (`useCollabStore`) completely decoupled from `useBoardStore` (`nodes`, `edges`), and render `LiveCursors` as an isolated overlay component subscribing only to `cursors`. |
| `PIT-03` | **Render Reverse Proxy Breaking Rate Limiters** | Always configure `app.set("trust proxy", 1)` in Express when running behind Render so `express-rate-limit` tracks each user's IP instead of grouping all traffic under Render's proxy IP. |
| `PIT-04` | **Gemini SDK Version Confusion** | Always use the current official `@google/genai` SDK (`new GoogleGenAI({ apiKey })`, `ai.models.generateContent(...)`)—do **not** install legacy `@google/generative-ai`. |
| `PIT-05` | **React Flow Parent Zone Ordering** | In `@xyflow/react`, parent `zone` nodes MUST appear **before** their child nodes in the `nodes[]` array, otherwise child coordinates break. Sort `zone` nodes first in both `patchApplier.js` and `Board` normalization. |
| `PIT-06` | **Socket.io CORS Mismatch** | Pass the exact same `CLIENT_URL` allowlist to both Express `cors()` and `new Server(httpServer, { cors: { origin: allowedOrigins, credentials: true } })`. |
| `PIT-07` | **Railway Private Redis IPv6 DNS (`ENOTFOUND redis.railway.internal`)** | Railway private service hostnames (`*.railway.internal`) resolve over IPv6, whereas `ioredis` defaults to IPv4 (`family: 4`). Always pass `family: 0` to `new Redis(url, { family: 0, ... })` for dual-stack IPv4/IPv6 compatibility across Railway Redis and Upstash. |
| `PIT-08` | **2026 Gemini AI Studio Model Deprecation (`gemini-2.5-flash` → `gemini-3.5-flash-lite` / `gemini-3-flash-preview`)** | New Google AI Studio free keys (`AQ.*`) authenticate directly via `new GoogleGenAI({ apiKey })` (Gemini Developer API, not `vertexai: true`) and reject deprecated `gemini-2.5-flash` with `404`. Default to `gemini-3.5-flash-lite` (primary) and `gemini-3-flash-preview` (fallback), keeping `static-fallback` as tier 3. |
| `PIT-09` | **Railway Free/Hobby Outbound SMTP Block (Ports 25/465/587)** | Railway Free/Trial/Hobby plans disable outbound SMTP, causing `nodemailer` to hang until client timeout. Bridge email delivery over HTTPS port 443 via an authenticated Vercel Node.js Function (`api/send-email.mjs`, constant-time Bearer `EMAIL_RELAY_SECRET`) which connects to `smtp.gmail.com:465` (open on Vercel) with 8s timeouts. |

---

## 6. Memory Update Rules (When & How to Update This File)

Update `docs/05-memory-update-and-recall.md` immediately whenever any of the following triggers occur:
1. **Phase Transition:** Update the **Phase Ledger** status (`PENDING` → `IN PROGRESS` → `DONE`) only after verification tests pass (`DEV-07`), and record the exact test pass summary.
2. **New Architectural Decision:** Append a new row (`ADR-010`, ...) whenever changing a library, database index, auth pattern, or API contract—and sync `docs/01`–`03` accordingly.
3. **Bug or Integration Pitfall Solved:** Append a new row (`PIT-07`, ...) recording the root cause and fix so future sessions never repeat the mistake.
4. **Deployment URLs / Live Config Changes:** Record non-secret deployment topology metadata (never secrets or tokens!).

### Session Change Log
- **2026-12-24:** Completed **Phase 0**. Reviewed `collaborative_whiteboard_ai_architecture_reviewer_blueprint.md`, expanded scope with 100% free-tier Frontend & Backend resume upgrades (Tier 1 + Tier 2), and authored `docs/README.md` + `docs/01` through `docs/05`.
- **2026-12-24:** Approved **"Living Blueprint Atelier"** UI/UX mockups and locked `docs/06-ui-ux-design-system.md` (`ADR-010`). Transitioned to **Phase 1** implementation.
- **2026-12-24:** Completed **Phase 1**. Built npm-workspaces monorepo (`@archboard/shared`, `@archboard/server`, `@archboard/client`), fixed `RULE-02` connected-server SPOF detection, implemented JWT refresh rotation + replay detection, isolated 24h demo sandboxes, Board RBAC, optimistic concurrency `409`, FIFO 10-snapshot & 25-board Atlas M0 caps, and Living Blueprint Atelier landing/auth/dashboard UI. Verified 22/22 automated tests + clean Vite build.
- **2026-12-24:** Overhauled full app visual design to **"Abyssal Atlas" (Dark) & "Atelier Parchment" (Light)** inspired by *Small Stories Vast Oceans* (bespoke `client/public/hero-atlas.jpg` split-horizon artwork, `UnderwaterMotes`, zero generic purple boxes) and completed **Phase 2** (full interactive React Flow whiteboard canvas, `CustomArchNode`, `CloudZoneNode`, animated `FlowEdge`, `NodePalette`, `Ctrl+K` `CommandPalette`, Undo/Redo, Dagre Auto-Layout, live Static Linter radar focus, `ShareModal`, `SnapshotDrawer`, and PNG/SVG/Mermaid/JSON/Markdown RFC export). Verified `shared` 5/5, `client` 3/3, and clean Vite production build (`6.20s`).
- **2026-12-24:** Completed **Phase 3** (Real-Time Multi-User Collaboration): implemented `socketAuth.js` JWT handshake auth, `boardSocket.js` granular `canvas-delta` sync with RBAC guards, anti-spoofing server identity stamping, sliding-window flood throttles, 2.5s debounced MongoDB flushes, `useCollabStore`, `LiveCursors`, `CollaboratorBar` (Follow Mode), peer selection rings, and `RoomChatDrawer` with node pinning. Verified 27/27 tests (`TC-WS-01..06` passing) + clean Vite build.
- **2026-12-24:** Completed **Phase 4 & Phase 5** (Full Project Delivery): implemented Google Gemini 2.5 AI Reviewer (`@google/genai`), SHA-256 response cache (`X-Cache: HIT/MISS`), `promptGuardService`, `reviewValidatorService` (node/edge ID grounding + Client→DB score cap `<= 65`), 3-tier fallback (`gemini-2.5-flash` → `gemini-2.5-flash-lite` → deterministic static fallback w/ 1-click patches), `GenerateDiagramModal` (Text-to-Architecture), `AISidebar`, `ReviewScoreCard` (radial gauge + sparkline), `BoilerplateViewer`, `patchApplier`, Vite `manualChunks` code splitting (`2.92s`, 0 warnings), `.github/workflows/ci.yml`, and root `README.md`. **33/33 automated tests passing across `shared`, `server`, and `client`.**
- **2026-12-24:** Added **Per-User Quotas, Email OTP Authentication (`nodemailer`), Redis Short-Lived Services (`ioredis` w/ Upstash/Railway + memory TTL fallback), Admin Role & `/admin` Console for `suryachandra2362000@gmail.com`, and `railway.json`** (`ADR-011`). Verified 36/36 tests passing + clean Vite build.
- **2026-12-24:** Provisioned live cloud infrastructure (non-secret topology metadata):
  - **MongoDB Atlas:** Org `Surya's Org - 2026-09-21`, Project `ArchBoard-AI` (`6b2d0c11eb3569e4ac37e71d`), Free M0 Cluster `ArchBoardCluster` (`US_EAST_1`, SRV host `archboardcluster.qaydgje.mongodb.net`), DB user `archboard_app`, IP access list `0.0.0.0/0`.
  - **Railway:** Project `ArchBoard-AI` (`73fd055e-736f-4d91-b25e-6ca7bc29f122`, env `production`), Services: `Redis` (`2a324050-ebae-4396-81f0-cd448cc752c5`, LIVE) and `archboard-api` (`ab648611-684b-4709-a121-42156eac2d86`), Public Domain: `https://archboard-api-production.up.railway.app`, GitHub: `surya236-chandra/Collaborative-Whiteboard-AI-Architecture-Reviewer@main`.
  - **Vercel:** Team `Surya's projects` (`team_5sD4TOOmBl3qD97L4dES2dbY`), Project `archboard-ai` (`prj_hoGtDfarv0seDO1ExP8cmlbUtE2t`), Primary Production URL: `https://archboard-ai-theta.vercel.app` (alias: `https://archboard-ai-suryas-projects-64c5e483.vercel.app`), `VITE_API_URL=https://archboard-api-production.up.railway.app`.
- **2026-12-24:** Shipped live production hardening & Canvas UX studio upgrades: upgraded Gemini defaults to live `gemini-3.5-flash-lite` / `gemini-3-flash-preview` w/ defensive LLM payload normalizer (`reviewValidatorService.js`), added authenticated Vercel HTTPS-to-Gmail email relay (`api/send-email.mjs`) bypassing Railway's outbound SMTP block, and upgraded whiteboard ergonomics with floating `NodeToolbar` 1-click `+ Connect Next`, `SelectionInspector` (node + edge protocol presets & reverse), live Request-Flow Traffic Simulator, palette search, blank-canvas quick-start guide, snap-to-grid toggle, undoable clear canvas, and `?` shortcuts cheatsheet.
- **2026-12-24:** Shipped **Staff-Grade Core Upgrade Suite (Bundle 1)** & fixed bottom-left telemetry/toolbar overlap: added route-level `React.lazy` + `ErrorBoundary`, 1-click IaC export (`docker-compose.yml` & Terraform `main.tf`), Interactive Scale/Latency/Cost Estimator drawer, Express `compression`, OpenAPI 3.1 `/api/docs` & `/api/openapi.json`, Kubernetes `/api/health/live` & `/api/health/ready`, Redis-backed distributed rate limiting + Socket.io `@socket.io/redis-adapter` horizontal Pub/Sub, Prometheus `/api/metrics`, 30-day TTL `AuditLog`, and live SRE Telemetry + Audit Trail tab inside `/admin`.
- **2026-12-24:** Shipped **Advanced Board Power Tools + AI Studio Suite**: added right-click `CanvasContextMenu`, `MultiSelectBar` (align/distribute + 1-click **Wrap in Cloud VPC Zone**), deterministic **Chaos Failure Blast-Radius Simulator** (`analyzeChaosFailure`), **Visual Snapshot Diff** (`diffArchitectureGraphs` inside `SnapshotDrawer`), **Canvas-Aware AI Co-Pilot** (`POST /api/ai/copilot` w/ grounded executable patches), and **FAANG Mock System Design Interviewer** (`POST /api/ai/interview/start` & `/grade` w/ Hire Signal rubric).
- **2026-12-25:** Added **User Profile & Account Governance (`/profile`)** (`PATCH /api/auth/profile`, `POST /api/auth/change-password`, `POST /api/auth/logout-all`, `GET /api/auth/export-data`, `DELETE /api/auth/account`) and hardened 8 deep security/concurrency edge cases (`EDGE-01..08`: Socket.io revoked-jti + suspended + `tokenValidAfter` enforcement, global session invalidation, `E11000` & malformed JSON error mapping, deleted-owner null safety, concurrent-delete 409→404 guard, collaborator cap & suspended invite block, 2-click board delete confirmation, and `beforeunload` unsaved changes warning).
