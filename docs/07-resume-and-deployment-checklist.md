# 07 — Resume Showcase & \$0/Month Deployment Checklist: ArchBoard AI

> **Navigation:** [Docs Index](./README.md) | [01 — Architecture](./01-architecture.md) | [02 — Security & Tests](./02-security-rules-and-test-cases.md) | [03 — Graphical Architecture](./03-graphical-architecture.md) | [04 — Anti-Hallucination](./04-anti-hallucination-and-spec-compliance-protocol.md) | [05 — Memory](./05-memory-update-and-recall.md) | [06 — UI/UX Design System](./06-ui-ux-design-system.md)

---

## 1. ATS-Ready Resume Bullet Points (Copy-Paste Ready)

**ArchBoard AI — Collaborative System Design Whiteboard & AI Architecture Reviewer**  
*React 18, Vite, Tailwind CSS, React Flow, Node.js, Express, Socket.io, MongoDB Atlas, Redis (`ioredis`), Google Gemini 2.5, Vitest*

- **Engineered a real-time collaborative system architecture whiteboard** (`@xyflow/react`, `Socket.io`, Zustand) supporting granular `canvas-delta` synchronization, optimistic concurrency control (`board.version`), 2.5s server-debounced persistence, live projected cursors, peer selection rings, viewport **Follow Mode**, Dagre auto-layout, 40-step Undo/Redo, and PNG/SVG/Mermaid/Markdown RFC exports.
- **Built a dual-layer grounded AI Architecture Reviewer** combining a zero-quota deterministic static graph linter (8 rules: Client→DB leak, SPOF, circular dependency DFS, uncached fan-in, orphan detection) with Google Gemini 2.5 Structured JSON output, prompt-injection delimiter isolation, post-generation node/edge ID grounding verification, **1-click canvas fix patches**, and a 3-tier free fallback chain.
- **Implemented Redis short-lived services (`ioredis`) & role-based governance** powering 10-minute 6-digit Email OTP verification/sign-in (`nodemailer`), per-user customizable hourly AI quotas, sub-ms SHA-256 AI review caching (`X-Cache: HIT`), instant JWT logout revocation, isolated 24h demo sandboxes, and an `/admin` User & Quota Management Console.
- **Hardened & verified end-to-end with 36 automated tests** (Vitest, Supertest, `mongodb-memory-server`, `socket.io-client`) covering OWASP/NoSQL injection, JWT refresh-token replay detection, WebSocket anti-spoofing, RBAC, prompt-injection sanitization, and GitHub Actions CI—deployed on a **100% \$0/month free-tier stack**.

---

## 2. Top Technical Interview Questions You Can Ace With This Project

1. **"How do you prevent concurrent multiplayer edits from overwriting each other?"**  
   → Granular `canvas-delta` operations (`node-move`, `node-upsert`, `node-delete`, `edge-upsert`, `edge-delete`) applied to an in-memory room buffer with monotonic `board.version` checks (`409 VERSION_CONFLICT` on stale REST saves) and 2.5s debounced MongoDB flushes to avoid Atlas M0 write storms.
2. **"How do you stop an LLM from hallucinating nonexistent components or being prompt-injected?"**  
   → Untrusted node labels and `customPrompt` are stripped of control chars/delimiter tags and wrapped in `<UNTRUSTED_DIAGRAM_DATA>`; output is validated by Zod; `reviewValidatorService.js` strips any `affectedNodeIds`/`affectedEdgeIds` absent from the submitted canvas and enforces a deterministic `score <= 65` ceiling whenever `RULE-01` (direct Client→DB exposure) exists.
3. **"Why did you separate Zustand into `useBoardStore` and `useCollabStore`?"**  
   → High-frequency remote cursor updates (~18–20 Hz) live exclusively in `useCollabStore` so moving a peer's mouse never triggers React Flow node re-renders.
4. **"How do you stay within 100% free-tier quotas (Gemini, Atlas M0 512 MB, Upstash Redis)?"**  
   → Two-level SHA-256 graph caching (Redis 1h hot cache + MongoDB persistent cache) burns zero AI tokens on repeat/reordered graphs; Atlas M0 is protected by Zod caps (≤ 150 nodes, `100kb` HTTP body limit), FIFO eviction (10 snapshots, 25 reviews/board), and 24h TTL auto-expiring demo sandboxes.

---

## 3. 10-Minute \$0/Month Live Deployment Checklist

### Step A — Push to GitHub
```bash
git branch -M main
git remote add origin https://github.com/<your-username>/archboard-ai.git
git push -u origin main
```
*(GitHub Actions `.github/workflows/ci.yml` will automatically run all 36 tests + Vite build on push.)*

### Step B — Free Services Setup (Zero Credit Card)
1. **MongoDB Atlas M0:** Create free M0 cluster → Database Access user → Network Access `0.0.0.0/0` → copy `MONGO_URI`.
2. **Upstash Redis (Free 500k cmds/mo) or Railway Redis:** Create DB → copy `REDIS_URL` (`rediss://...`).
3. **Google AI Studio:** Create free API key → copy into `GEMINI_API_KEY`.
4. **Gmail SMTP (Free):** Enable 2-Step Verification on `suryachandra2362000@gmail.com` → generate a 16-char **App Password** → set `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER=suryachandra2362000@gmail.com`, `SMTP_PASS=<16-char-app-password>`.

### Step C — Deploy Backend (Railway or Render)
- **Railway:** New Project → Deploy from GitHub Repo → automatically reads `railway.json` → set all env vars from `server/.env.example` (`NODE_ENV=production`, `COOKIE_SECURE=true`, `ADMIN_EMAIL=suryachandra2362000@gmail.com`).
- **Render (Free Forever):** New Web Service → Root `.` → Build `npm install` → Start `npm run start --workspace=server` → Health Check `/api/health` → set same env vars.

### Step D — Deploy Frontend (Vercel Hobby — Free Forever)
- Import GitHub Repo on Vercel → Root `.` → Build Command `npm run build --workspace=client` → Output Directory `client/dist` → Env Var `VITE_API_URL=https://<your-backend-url>`.
- Finally, update `CLIENT_URL=https://<your-vercel-domain>.vercel.app` on Railway/Render and redeploy so CORS + `HttpOnly` refresh cookies work across origins.
