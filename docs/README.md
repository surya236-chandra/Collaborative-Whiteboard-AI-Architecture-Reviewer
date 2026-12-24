# ArchBoard AI — Engineering Specification & Governance Docs

> **Project:** ArchBoard AI — Real-Time Collaborative System Design Whiteboard & AI Architecture Reviewer  
> **Cost Constraint:** **100% Free Tier (\$0/month)** — Zero paid subscriptions, zero credit-card-gated APIs  
> **Origin Blueprint:** [collaborative_whiteboard_ai_architecture_reviewer_blueprint.md](./collaborative_whiteboard_ai_architecture_reviewer_blueprint.md)

---

## Documentation Index

- [01 — Architecture](./01-architecture.md)
- [02 — Security Rules & Test Cases](./02-security-rules-and-test-cases.md)
- [03 — Graphical Architecture](./03-graphical-architecture.md)
- [04 — Anti-Hallucination & Spec Compliance Protocol](./04-anti-hallucination-and-spec-compliance-protocol.md)
- [05 — Memory Update & Recall](./05-memory-update-and-recall.md)
- [06 — UI/UX Design System](./06-ui-ux-design-system.md)
- [07 — Resume & Deployment Checklist](./07-resume-and-deployment-checklist.md)

---

## Reading Order & Source-of-Truth Hierarchy

1. **[01 — Architecture](./01-architecture.md)** defines the canonical system design, npm-workspace structure, Mongoose schemas, REST API, Socket.io protocol, AI pipeline, and free-tier deployment topology.
2. **[02 — Security Rules & Test Cases](./02-security-rules-and-test-cases.md)** defines mandatory security invariants, OWASP/WebSocket/LLM threat mitigations, and the executable 41-case verification suite (`TC-*`).
3. **[03 — Graphical Architecture](./03-graphical-architecture.md)** provides visual Mermaid diagrams of every runtime flow, entity relationship, component tree, and defense-in-depth boundary.
4. **[04 — Anti-Hallucination & Spec Compliance Protocol](./04-anti-hallucination-and-spec-compliance-protocol.md)** governs both AI coding agents building the repository (Part A) and the runtime Gemini AI Reviewer inspecting user diagrams (Part B).
5. **[05 — Memory Update & Recall](./05-memory-update-and-recall.md)** tracks live build phases, Architectural Decision Records (ADRs), free-tier constraints, known pitfalls, and session handoff rules.
6. **[06 — UI/UX Design System](./06-ui-ux-design-system.md)** defines the approved *"Living Blueprint Atelier"* color tokens, editorial typography, motion primitives, and screen-by-screen visual specifications.

> **Conflict Resolution Rule:** Whenever the original high-level blueprint and `docs/01`–`05` differ, **`docs/01`–`05` take precedence** as the expanded, security-hardened, and implementation-ready specification.
