# 06 — UI/UX Design System: "Abyssal Atlas" (Editorial Spatial Atelier)

> **Status:** Approved Visual & Motion System (v2.0 — Painterly Split-Horizon Overhaul)  
> **Inspiration:** *Small Stories Vast Oceans* painterly editorial split-horizon aesthetic (zero generic purple SaaS boxes)  
> **Cost Constraint:** 100% Free (Google Fonts, Tailwind CSS, static bespoke hero artwork `client/public/hero-atlas.jpg`, Canvas2D underwater motes, pure CSS animations, `@xyflow/react`, `lucide-react`)  
> **Navigation:** [Docs Index](./README.md) | [01 — Architecture](./01-architecture.md) | [02 — Security & Tests](./02-security-rules-and-test-cases.md) | [03 — Graphical Architecture](./03-graphical-architecture.md) | [04 — Anti-Hallucination](./04-anti-hallucination-and-spec-compliance-protocol.md) | [05 — Memory](./05-memory-update-and-recall.md)

---

## 1. Aesthetic Philosophy & Palette Lock (v2.0)

- **Zero Generic Purple SaaS Chrome:** Replaced boxed dark-indigo gradients with a museum-grade editorial split-horizon world:
  - **Surface Sky / Light Mode ("Atelier Parchment"):** `#EAE6DD` canvas, `#F4F1EA` surface, `#0E1113` matte engraving ink.
  - **Submerged Depths / Dark Mode ("Abyssal Teal"):** `#041319` deep ocean canvas, `#071E27` surface, `#F2EFE9` warm alabaster ink, `#93AEB5` sea-mist secondary text.
  - **Signature Accents:** **Vermilion Crimson (`#C9412E`)** focal CTAs & alerts + **Sunbeam Teal (`#45B8AC`)** flowing data streams & healthy telemetry.
- **Typography:** `Playfair Display` + `Cormorant Garamond` (tight-tracked editorial serif display), `IBM Plex Mono` (whisper-quiet `9px–11px` uppercase telemetry), `Plus Jakarta Sans` (crisp canvas/UI body).
- **Living Motion:** Mouse-parallax depth on full-bleed `hero-atlas.jpg`, `UnderwaterMotes` bioluminescent Canvas2D particles below the waterline, live cursor coordinate readout (`lat/lon`), animated 4-bar telemetry waveform, vertical depth-scale navigator (`EXPLORE THE DEPTHS`), and animated flowing data pulses on interactive architecture edges.

---

## 2. Typography System (100% Free Google Fonts)

Load via Google Fonts in `client/index.html`:
```html
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
```

| Role | Font Family | Weights | Tracking / Line Height | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Display / Hero** | `'Instrument Serif', Georgia, serif` | `400` | `-0.02em` / `1.04` | Hero headline, Auth split headline, Dashboard greeting |
| **UI & Canvas Labels** | `'Plus Jakarta Sans', system-ui, sans-serif` | `400, 500, 600, 700` | `-0.01em` / `1.45` | Buttons, node labels, modals, sidebar copy |
| **Telemetry & Code** | `'JetBrains Mono', ui-monospace, monospace` | `400, 500, 600` | `+0.04em` / `1.5` | Coordinates, `ONLINE ●`, `REV v7`, node tags, AI scores, boilerplate code |

---

## 3. Dual-Theme Color Tokens (CSS Custom Properties)

Defined on `:root` (`[data-theme="dark"]` default) and `[data-theme="light"]` in `client/src/index.css`:

| Semantic Token | Dark Mode ("Abyssal Blueprint") | Light Mode ("Drafting Parchment") | Role |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#050811` | `#F5F3EE` | Infinite whiteboard & page backdrop |
| `--bg-surface` | `#0A101F` | `#FAF8F4` | Secondary panels & bento strips |
| `--bg-glass` | `rgba(13, 18, 32, 0.76)` | `rgba(255, 255, 255, 0.80)` | Floating top bar, palette, bottom dock, AI drawer |
| `--bg-node` | `rgba(19, 25, 42, 0.90)` | `rgba(255, 255, 255, 0.95)` | Custom React Flow architecture node cards |
| `--border-hairline` | `rgba(148, 163, 184, 0.14)` | `rgba(15, 23, 42, 0.10)` | `1px` crisp dividers, card edges, HUD shells |
| `--border-specular` | `rgba(255, 255, 255, 0.16)` | `rgba(255, 255, 255, 0.90)` | Top-edge subtle glass highlight |
| `--grid-dot` | `rgba(148, 163, 184, 0.18)` | `rgba(15, 23, 42, 0.16)` | Infinite canvas dot pattern |
| `--text-primary` | `#F8FAFC` | `#0F172A` | Primary headings & node titles |
| `--text-secondary` | `#94A3B8` | `#475569` | Subtitles, metadata, descriptions |
| `--text-muted` | `#64748B` | `#94A3B8` | Placeholders, inactive icons, coordinate ticks |
| `--accent-indigo` | `#6366F1` | `#4F46E5` | Primary AI gradient start, active selection |
| `--accent-cyan` | `#38BDF8` | `#0284C7` | Glowing data-flow pulses, primary AI gradient end |
| `--accent-emerald` | `#10B981` | `#059669` | Online pulse dot, Saved state, high AI score (`>= 80`) |
| `--accent-amber` | `#F59E0B` | `#D97706` | Medium warnings, static linter badge |
| `--accent-coral` | `#F43F5E` | `#E11D48` | High-severity AI issue halo, SPOF/Security alert |

### Infrastructure Tier Semantic Palette (`NODE_TYPES`)
| Node Type | Accent Hex | Visual Role |
| :--- | :--- | :--- |
| `client` | `#38BDF8` (Sky Cyan) | Browser / Mobile edge |
| `load_balancer` | `#22D3EE` (Bright Cyan) | Traffic distribution |
| `api_gateway` | `#818CF8` (Soft Indigo) | Auth & routing edge |
| `server` | `#6366F1` (Electric Indigo) | Compute services |
| `database` | `#10B981` (Emerald) | Persistent SQL/NoSQL |
| `cache` | `#F43F5E` (Vermilion/Redis) | In-memory cache |
| `queue` | `#F59E0B` (Amber) | Async broker / Kafka |
| `external_api` | `#A855F7` (Violet) | External AI / SaaS API |
| `storage` | `#14B8A6` (Teal) | Object / Blob storage |
| `note` | `#94A3B8` (Slate) | Architecture note |
| `zone` | `rgba(99, 102, 241, 0.12)` dashed | Cloud VPC / Subgraph container |

---

## 4. Living Motion & Micro-Interaction Primitives

All animations MUST honor `@media (prefers-reduced-motion: reduce)` by disabling continuous motion gracefully.

1. **Interactive Particle Constellation (`ParticleConstellation.jsx`):**
   - Lightweight HTML5 `<canvas>` 2D renderer on Landing & Auth pages (`~55` drifting particles with proximity threads and soft pointer attraction; capped at 60fps via `requestAnimationFrame`, automatically paused on `document.hidden`).
2. **Architectural Crosshair Frame (`ArchitecturalGridFrame.jsx`):**
   - Fine `1px` outer structural borderlines with crisp `+` registration marks at corners and glowing ambient radial orbs.
3. **Animated Flowing Data Edges (`FlowEdge.jsx`):**
   - Custom React Flow SVG edge using smooth bezier paths + animated `stroke-dasharray` light pulse stream (`@keyframes arch-flow-pulse`) so connected systems look alive with live traffic.
4. **AI Scan Sweep (`AIScanOverlay.jsx`):**
   - While `isReviewing === true`, a translucent cyan/indigo horizontal gradient scanline sweeps softly across the canvas until the grounded JSON review returns.
5. **Pulsing Issue Radar Halo:**
   - Nodes matching `useAIStore.highlightedNodeIds` display a crisp coral-red border (`#F43F5E`), corner warning triangle badge, and subtle radial `@keyframes radar-pulse` glow while the canvas smoothly `fitView`s onto them.
6. **1-Click "Apply Fix" Entry Transition:**
   - Newly patched nodes animate in with a brief emerald-cyan entrance glow so users immediately notice what changed.
7. **Hardware-Accelerated Multiplayer Cursors:**
   - Remote cursors interpolate via CSS `transition: transform 80ms linear` using `translate3d(x, y, 0)` inside an isolated `useCollabStore` layer (zero React Flow node re-renders).

---

## 5. Page-by-Page Layout Specifications

1. **Landing Page (`LandingPage.jsx`):**
   - **Telemetry Top Bar (`64px`):** Brand logo + minimal uppercase nav + live monospace pill (`FREE TIER · GEMINI 2.5 · ONLINE ●`) + theme toggle + `ENTER CANVAS`.
   - **Split Living Hero:** Left editorial serif headline (`Architect Bold Systems. Watch Them Come Alive.`) + concise subcopy + high-contrast primary `LAUNCH DEMO →` button + frosted `EXPLORE BLUEPRINTS` button; Right interactive live animated architecture preview card with drifting mock cursors (`Maya`, `Arjun`), glowing data edges, and floating `92/100` score ring (`+34 after AI Fix`).
   - **4-Column Numbered Bento Strip (`01`–`04`):** *01 Live Multiplayer Canvas*, *02 Grounded AI Review*, *03 Instant Static Linter*, *04 Multi-Format Export (PNG/SVG/Mermaid/MD)*.
2. **Auth Page (`AuthPage.jsx`):**
   - Split screen: Left living constellation & editorial showcase; Right frosted glass Sign In / Register card with prominent **"Instant Demo Sandbox (No Signup)"** CTA.
3. **Dashboard Page (`DashboardPage.jsx`):**
   - Editorial serif greeting + workspace telemetry bar (`ACTIVE BOARDS · AVG SCORE · SYNCED`) + search/filter pills + visual **Mini-Map Board Cards** (live SVG node-edge preview thumbnails, AI Score ring, collaborator badges, delete/share actions) + **Starter Blueprint Shelf** (4 templates including *"Fix This Flawed Monolith"*).
4. **Board Workspace (`BoardPage.jsx`):**
   - Full-viewport infinite dot-grid canvas (`100vw × 100vh`, `overflow-hidden`).
   - **Floating Glass Top Bar:** Back to Dashboard, inline editable board title, `Saved` emerald dot, collaborator avatar stack + `Follow`, `Share`, glowing `Review with AI` pill.
   - **Floating Left Node Palette:** Draggable/clickable component list with tier-colored icons + `Ctrl+K` shortcut hint.
   - **Floating Bottom-Center Dock:** Undo/Redo, Auto-Layout (Dagre), Zoom %, Fit View, **Live Static Linter Pill** (e.g., `2 Warnings`), Snapshots, Chat, Export.
   - **Bottom-Left Telemetry Strip:** `X: 642 · Y: 318 · ZOOM 100% · REV v7 · ONLINE ●`.
   - **Collapsible Right AI Drawer (`380px`):** Focus mode tabs (*General*, *Scalability*, *Security*, *Code*), circular radial **Score Gauge** + inline SVG **Score Sparkline**, severity-tagged **Issue Cards** (`Locate` + `Apply Fix`), and macOS-styled **Boilerplate Code Viewer** + History tab.
