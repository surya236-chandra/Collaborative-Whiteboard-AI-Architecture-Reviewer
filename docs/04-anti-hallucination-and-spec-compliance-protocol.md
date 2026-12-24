# 04 — Anti-Hallucination & Spec Compliance Protocol: ArchBoard AI

> **Status:** Mandatory Engineering & Runtime AI Governance (v1.0)  
> **Dual Scope:** Governs **(Part A)** AI Coding Agents & Developers building this codebase, AND **(Part B)** the Runtime Gemini AI Architecture Reviewer inside ArchBoard AI.  
> **Navigation:** [Docs Index](./README.md) | [01 — Architecture](./01-architecture.md) | [02 — Security & Tests](./02-security-rules-and-test-cases.md) | [03 — Graphical Architecture](./03-graphical-architecture.md) | [05 — Memory](./05-memory-update-and-recall.md)

---

## Part A — Coding Agent & Developer Spec Compliance Protocol

### A.1 Canonical Source-of-Truth Hierarchy
When implementing, refactoring, or debugging any part of **ArchBoard AI**, consult sources in strict precedence order:

1. **Actual Verified Code & Passing Test Output** (ground truth of what exists right now)
2. **[01 — Architecture](./01-architecture.md)** & **[02 — Security Rules & Test Cases](./02-security-rules-and-test-cases.md)** (authoritative target contracts)
3. **[03 — Graphical Architecture](./03-graphical-architecture.md)** (authoritative runtime flow & schema visuals)
4. **[05 — Memory Update & Recall](./05-memory-update-and-recall.md)** (decisions, pitfalls, and current phase status)
5. **[Original Blueprint](./collaborative_whiteboard_ai_architecture_reviewer_blueprint.md)** (historical baseline; superseded wherever `docs/01`–`05` expand or tighten rules)

### A.2 Hard Anti-Hallucination Rules for Code Generation (`DEV-01` – `DEV-08`)

| Rule ID | Mandatory Invariant | Prohibited Behavior |
| :--- | :--- | :--- |
| `DEV-01` | **Read Before Edit:** Always read the target file and its imported `@archboard/shared` schema before modifying or referencing symbols. | Guessing file paths, export names, Mongoose field names, or Zustand actions from memory. |
| `DEV-02` | **Contract Lock:** Every REST route, Socket.io event name, Mongoose field, and Zod schema MUST match `docs/01-architecture.md` verbatim. If a contract must change, update `docs/01` and `docs/05` in the same change set. | Silently renaming `/api/boards/:roomId` to `/api/board/:id`, inventing undocumented Socket events, or drifting client/server payloads. |
| `DEV-03` | **Strict 100% Free-Tier Enforcement:** Never introduce paid SaaS services, credit-card-required APIs, or proprietary paid npm packages. | Adding OpenAI paid keys, Redis Cloud paid add-ons, Clerk/Auth0 paid tiers, Sentry paid SDKs, or paid diagram libraries (e.g., GoJS, JointJS+). |
| `DEV-04` | **Verified Dependencies Only:** Only import packages declared in the workspace's `package.json` and verified installed via npm. | Importing unverified packages, deprecated `@google/generative-ai` instead of `@google/genai`, or React Flow v11 (`reactflow`) instead of v12 (`@xyflow/react`). |
| `DEV-05` | **Verified Environment Variables Only:** Every `process.env.*` or `import.meta.env.*` reference MUST be registered in `server/src/config/env.js` and documented in `.env.example`. | Silently reading undeclared env vars or leaking `GEMINI_API_KEY` / `JWT_*` into `VITE_*` client env vars. |
| `DEV-06` | **Security Non-Regression:** Never weaken, comment out, or bypass `SEC-01` through `SEC-12` (auth, RBAC, Zod validation, prompt guard, rate limiters, Atlas M0 caps) to make a feature or test pass. | Disabling CORS checks, setting `origin: "*"` with credentials, skipping `socketAuth`, or removing rate limits. |
| `DEV-07` | **Evidence-Based Completion Claims:** Never claim a phase, bug fix, or test suite works without actually executing the build/test command and observing exit code `0`. | Saying "tests should pass" or "build looks good" without running Vitest / Vite build. |
| `DEV-08` | **Explicit Uncertainty Escalation:** When a requirement or external API behavior is ambiguous or a command fails unexpectedly, stop, report the exact observed error, and ask or verify documentation instead of fabricating workarounds. | Mocking out broken production code to hide errors or inventing fake API fields. |

### A.3 Pre-Merge Spec Compliance Gate
Before marking any build phase complete in `docs/05-memory-update-and-recall.md`:
- [ ] All shared types/constants live in `shared/src/` (no duplicated node lists or duplicate validation rules between client and server).
- [ ] Every new REST route uses `validateMiddleware` (Zod) and explicit RBAC middleware (`authMiddleware` + `boardRbacMiddleware`).
- [ ] Every new Socket handler checks `socket.data.roomRoles[roomId]` and validates its payload with Zod.
- [ ] Zero `dangerouslySetInnerHTML`, `eval`, or `new Function` occurrences across the repository.
- [ ] Zero paid services or undocumented environment variables introduced.
- [ ] All corresponding `TC-*` tests from `docs/02-security-rules-and-test-cases.md` execute and pass.

---

## Part B — Runtime AI Architecture Reviewer Anti-Hallucination Protocol

Because **ArchBoard AI** uses Google Gemini (`@google/genai`) to critique user diagrams and generate patches/diagrams, **hallucinated architecture feedback would directly undermine the product's core credibility**. The runtime pipeline MUST enforce the following 6 controls (`AI-01` – `AI-06`).

### `AI-01` — Grounding on Canonical Serialized Graph + Verified Static Metrics
- Never send raw bloated React Flow UI properties (`dragging`, `measured`, `selected`, CSS styles) to Gemini.
- Serialize the canvas into a minimal, deterministic canonical payload containing ONLY verified graph facts:
  ```json
  {
    "boardTitle": "MERN + Redis E-Commerce",
    "focusMode": "scalability",
    "metrics": {
      "nodeCount": 6,
      "edgeCount": 5,
      "hasLoadBalancer": false,
      "hasCache": true,
      "hasQueue": false,
      "cyclesDetected": 0,
      "orphanNodeIds": []
    },
    "staticFindings": [
      { "ruleId": "RULE-02", "severity": "high", "affectedNodeIds": ["n_api_1"] }
    ],
    "nodes": [
      { "id": "n_client_1", "type": "client", "label": "React Web App", "notes": "" },
      { "id": "n_api_1", "type": "server", "label": "Express API", "notes": "Single container" }
    ],
    "edges": [
      { "id": "e1", "source": "n_client_1", "target": "n_api_1", "label": "HTTPS REST" }
    ]
  }
  ```
- System prompt MUST instruct Gemini:
  - Cite **only** node IDs and edge IDs present in `nodes[]` / `edges[]`.
  - Never invent components the user did not draw (e.g., do not claim "your Kafka cluster is misconfigured" if no `queue` node exists—instead say "No message queue is present").
  - Acknowledge and expand upon all `staticFindings` without contradicting deterministic graph facts (e.g., if `metrics.cyclesDetected === 0`, do not claim a circular dependency exists).

### `AI-02` — Strict Structured Output Schema Enforcement
- Call `@google/genai` with `responseMimeType: "application/json"` and a strict `responseSchema`.
- Immediately validate parsed output on the server with Zod (`AIReviewResponseSchema` in `@archboard/shared`):
  - `score`: integer `0..100`
  - `summary`: non-empty string (`<= 600` chars)
  - `strengths`: array of `0..8` strings
  - `issues`: array of `0..12` objects (`id`, `severity`, `category`, `title`, `description`, `recommendation`, `affectedNodeIds[]`, `affectedEdgeIds[]`)
  - `suggestedPatches`: array of `0..5` validated patch objects
  - `boilerplateCode`: `{ language, filename, code }`

### `AI-03` — Post-Generation Referential Integrity Filter (`reviewValidatorService.js`)
Before persisting or returning any AI review to the client, execute deterministic server-side grounding checks:
1. Build `validNodeIds = new Set(submittedNodes.map(n => n.id))` and `validEdgeIds = new Set(submittedEdges.map(e => e.id))`.
2. For every item in `issues[]`:
   - Filter `affectedNodeIds` to `id => validNodeIds.has(id)`.
   - Filter `affectedEdgeIds` to `id => validEdgeIds.has(id)`.
   - Log a warning (`hallucinatedIdsStripped`) via Pino whenever an ID is removed so hallucination rate is observable.
3. For every item in `suggestedPatches[]`:
   - Validate every `addNode` op uses an allowed `NODE_TYPES` key and generates a non-colliding ID (`patch_<nanoid>`).
   - Validate every `addEdge` op connects either existing `validNodeIds` OR newly added IDs declared earlier inside the same patch.
   - Validate every `updateNode` op targets an existing `validNodeIds` member.
   - Drop any individual malformed patch cleanly without failing the entire review.
4. For `POST /api/ai/generate` (Text-to-Architecture):
   - Validate every generated node `type` ∈ `NODE_TYPES` (map unknown types safely to `server` or reject).
   - Drop any generated edge whose `source` or `target` does not exist in generated `nodes[]`.
   - Enforce `4 <= nodes.length <= 18` and `edges.length <= 30`.

### `AI-04` — Deterministic Score Sanity Bounds
- Cross-check Gemini's numeric `score` against deterministic `staticFindings`:
  - If `RULE-01` (Direct `client → database` exposure) is present, cap maximum returned score at **65** even if a prompt-injection attempt tries to coerce Gemini into returning `100`.
  - If the canvas has `0` non-note nodes, reject the request with `400 EMPTY_DIAGRAM` before calling Gemini (saves quota and prevents nonsensical reviews).

### `AI-05` — Prompt-Injection Containment Verification
- `promptGuardService.js` wraps all untrusted user text inside `<UNTRUSTED_DIAGRAM_DATA>...</UNTRUSTED_DIAGRAM_DATA>` after escaping any closing tag tokens.
- If the model outputs forbidden system-prompt leakage markers or fails Zod schema parsing twice, discard the model output and invoke `AI-06` fallback cleanly.

### `AI-06` — Graceful Deterministic Fallback (Zero Broken Demos)
If Gemini Primary (`gemini-2.5-flash`) fails with 429/503/timeout/invalid-JSON:
1. Retry once with Gemini Fallback (`gemini-2.5-flash-lite`).
2. If still unavailable (or `GEMINI_API_KEY` is unconfigured in local dev), generate a transparent deterministic report from `staticFindings` with:
   - `provider: "static-fallback"`
   - Clear UI badge: *"Deterministic Local Analysis (Free AI quota temporarily reached — showing verified static checks)"*
   - Score computed deterministically: `max(20, 100 - high*18 - medium*10 - low*4)`
   - Zero hallucination risk and 100% uptime for recruiters.
