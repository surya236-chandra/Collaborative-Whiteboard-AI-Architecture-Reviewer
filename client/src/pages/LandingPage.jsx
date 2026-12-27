import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Circle, Loader2, Menu, Moon, Sparkles, Sun, X } from "lucide-react";
import { NODE_META, STARTER_TEMPLATE_LIST, analyzeGraph } from "@archboard/shared";
import { useAuthStore } from "../store/useAuthStore.js";
import { UnderwaterMotes } from "../components/layout/UnderwaterMotes.jsx";

function InteractiveDepthTopology({ template, isDark }) {
  const analysis = useMemo(
    () => analyzeGraph(template.nodes || [], template.edges || []),
    [template]
  );

  const visibleNodes = useMemo(
    () => (template.nodes || []).filter((n) => n.data?.archType !== "zone"),
    [template]
  );

  const posMap = useMemo(() => {
    if (!visibleNodes.length) return new Map();
    const xs = visibleNodes.map((n) => n.position.x);
    const ys = visibleNodes.map((n) => n.position.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs, minX + 120);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys, minY + 120);

    return new Map(
      visibleNodes.map((n) => [
        n.id,
        {
          x: 92 + ((n.position.x - minX) / (maxX - minX || 1)) * 456,
          y: 52 + ((n.position.y - minY) / (maxY - minY || 1)) * 216
        }
      ])
    );
  }, [visibleNodes]);

  const flaggedIds = useMemo(() => {
    const s = new Set();
    analysis.findings.forEach((f) => {
      if (f.severity === "high") f.affectedNodeIds.forEach((id) => s.add(id));
    });
    return s;
  }, [analysis]);

  const svgBgDot = isDark ? "rgba(184,209,216,0.22)" : "rgba(15,19,22,0.18)";
  const cardFill = isDark ? "#09212B" : "#FFFFFF";
  const cardStroke = isDark ? "rgba(184,209,216,0.38)" : "rgba(15,19,22,0.28)";
  const titleFill = isDark ? "#F5F2EC" : "#0F1316";
  const subFill = isDark ? "#B8D1D8" : "#36434A";
  const wireStroke = isDark ? "rgba(184,209,216,0.3)" : "rgba(15,19,22,0.22)";
  const flowStroke = isDark ? "#4DD2C6" : "#0B6771";
  const dangerStroke = isDark ? "#E04F3A" : "#BA2F20";

  return (
    <div className="grid gap-6 sm:gap-10 lg:grid-cols-12 lg:items-center">
      {/* Live Topology SVG */}
      <div className="relative overflow-hidden border border-[var(--border-strong)] bg-surface p-3.5 sm:p-5 lg:col-span-7">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] font-medium tracking-[0.12em] text-muted sm:text-[11px] sm:tracking-[0.14em]">
          <span className="truncate">TOPOLOGY // {template.title.toUpperCase()}</span>
          <span className="shrink-0 font-semibold text-sea">
            STATIC SCORE: {analysis.deterministicScore}/100
          </span>
        </div>

        <svg className="h-[210px] w-full sm:h-[280px] md:h-[300px]" viewBox="0 0 640 320" fill="none">
          <defs>
            <pattern id="abyssDots" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="1.5" cy="1.5" r="0.9" fill={svgBgDot} />
            </pattern>
          </defs>
          <rect width="640" height="320" fill="url(#abyssDots)" />

          {(template.edges || []).map((e) => {
            const s = posMap.get(e.source);
            const t = posMap.get(e.target);
            if (!s || !t) return null;
            const mx = (s.x + t.x) / 2;
            const d = `M ${s.x} ${s.y} C ${mx} ${s.y}, ${mx} ${t.y}, ${t.x} ${t.y}`;
            const isDanger = e.label?.toLowerCase().includes("sql");
            return (
              <g key={e.id}>
                <path
                  d={d}
                  stroke={isDanger ? "rgba(224,79,58,0.4)" : wireStroke}
                  strokeWidth="1.6"
                />
                <path
                  d={d}
                  stroke={isDanger ? dangerStroke : flowStroke}
                  strokeWidth="2.1"
                  className="animate-flow-edge"
                />
              </g>
            );
          })}

          {visibleNodes.map((n) => {
            const p = posMap.get(n.id);
            if (!p) return null;
            const isFlagged = flaggedIds.has(n.id);
            const accent = isFlagged
              ? dangerStroke
              : NODE_META[n.data?.archType]?.accent || flowStroke;
            return (
              <g key={n.id} transform={`translate(${p.x - 74}, ${p.y - 24})`}>
                <rect
                  width="148"
                  height="48"
                  rx="2"
                  fill={cardFill}
                  stroke={isFlagged ? dangerStroke : cardStroke}
                  strokeWidth={isFlagged ? "1.6" : "1"}
                />
                <rect width="3.5" height="48" rx="1" fill={accent} />
                <text
                  x="13"
                  y="21"
                  fill={titleFill}
                  fontSize="11"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontWeight="600"
                >
                  {(n.data?.label || n.id).slice(0, 21)}
                </text>
                <text
                  x="13"
                  y="36"
                  fill={isFlagged ? dangerStroke : subFill}
                  fontSize="9"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="500"
                >
                  {(n.data?.tag || n.data?.archType || "").slice(0, 20)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Live Deterministic Audit Findings */}
      <div className="space-y-4 sm:space-y-5 lg:col-span-5">
        <div className="font-mono text-[10px] font-semibold tracking-[0.16em] text-sea sm:text-[11px] sm:tracking-[0.18em]">
          LIVE STATIC LINTER · 0 AI QUOTA USED
        </div>
        <h3 className="font-serif text-2xl text-ink sm:text-3xl">{template.title}</h3>
        <p className="text-sm leading-relaxed text-muted">{template.subtitle}</p>

        {analysis.findings.length === 0 ? (
          <div className="border-l-2 border-sea bg-surface px-4 py-3 font-mono text-xs text-ink">
            ✓ Zero structural anti-patterns detected. Ready for deep Gemini scalability &amp;
            security critique.
          </div>
        ) : (
          <div className="space-y-2.5">
            {analysis.findings.slice(0, 3).map((f) => (
              <div
                key={`${f.ruleId}-${f.title}`}
                className="border-l-2 border-vermilion bg-surface px-4 py-3"
              >
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider">
                  <span className="uppercase text-vermilion">{f.severity}</span>
                  <span className="text-muted">·</span>
                  <span className="text-sea">{f.ruleId}</span>
                </div>
                <div className="mt-0.5 text-sm font-semibold text-ink">{f.title}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const PILLARS = [
  {
    idx: "01",
    label: "MULTIPLAYER SYNC",
    detail: "Granular Socket.io delta synchronization, Follow Mode viewports, and live cursors."
  },
  {
    idx: "02",
    label: "GROUNDED GEMINI AI",
    detail: "Structured JSON reviews with SHA-256 caching, node-ID grounding, and 1-click fixes."
  },
  {
    idx: "03",
    label: "ZERO-QUOTA LINTER",
    detail: "Deterministic Client→DB, SPOF, circular dependency, and cache checks as you draw."
  },
  {
    idx: "04",
    label: "EXPORT EVERYTHING",
    detail: "Instant PNG, SVG, Mermaid.js diagrams, portable JSON, and Markdown RFC reports."
  }
];

export function LandingPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const theme = useAuthStore((s) => s.theme);
  const toggleTheme = useAuthStore((s) => s.toggleTheme);
  const demoLogin = useAuthStore((s) => s.demoLogin);

  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [coords, setCoords] = useState({ lat: "25.2048", lon: "55.2708" });
  const [activeTplId, setActiveTplId] = useState("flawed-monolith");
  const [launching, setLaunching] = useState(false);
  const [demoError, setDemoError] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isDark = theme === "dark";

  const activeTemplate = useMemo(
    () => STARTER_TEMPLATE_LIST.find((t) => t.id === activeTplId) || STARTER_TEMPLATE_LIST[0],
    [activeTplId]
  );

  function handleHeroPointerMove(e) {
    const nx = e.clientX / window.innerWidth - 0.5;
    const ny = e.clientY / window.innerHeight - 0.5;
    setParallax({ x: -nx * 18, y: -ny * 12 });
    setCoords({
      lat: (25.2048 + ny * 0.42).toFixed(4),
      lon: (55.2708 + nx * 0.64).toFixed(4)
    });
  }

  async function handleLaunchDemo(targetTemplateId = "flawed-monolith") {
    setLaunching(true);
    setDemoError("");
    try {
      const data = await demoLogin();
      const match = data.seededBoards?.find((b) => b.templateId === targetTemplateId);
      navigate(match ? `/board/${match.roomId}` : "/dashboard");
    } catch (err) {
      setDemoError(err.message || "Backend server unreachable on port 5000.");
    } finally {
      setLaunching(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* SECTION 1: FULL-BLEED PAINTERLY SPLIT-HORIZON HERO */}
      <section
        onPointerMove={handleHeroPointerMove}
        className="relative flex min-h-[100svh] w-full flex-col justify-between overflow-hidden"
      >
        <div
          className="absolute inset-0 transition-transform duration-300 ease-out will-change-transform"
          style={{
            transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0) scale(1.06)`
          }}
        >
          <img
            src="/hero-atlas.jpg"
            alt="ArchBoard AI painterly split-horizon ocean and system architecture illustration"
            className="h-full w-full object-cover object-center"
          />
        </div>

        {/* Crisp light mist scrim behind upper-left editorial typography */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_18%_22%,rgba(237,233,224,0.68)_0%,rgba(237,233,224,0.28)_40%,transparent_68%)]"
        />

        {/* Deep abyssal underwater scrim at bottom so ivory underwater telemetry is ALWAYS >12:1 contrast */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#031016]/90 via-[#041319]/45 to-transparent"
        />

        <UnderwaterMotes startYRatio={0.54} />

        {/* FRAMELESS HIGH-CONTRAST TOP TELEMETRY BAR */}
        <header className="relative z-30 flex items-center justify-between px-4 pt-4 sm:px-10 sm:pt-6 md:px-14">
          <div className="flex items-center gap-3 sm:gap-4 md:gap-7">
            <button
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.22em] text-[#0f1316] sm:gap-2.5 sm:tracking-[0.24em]"
            >
              <span className="h-2 w-2 rounded-full bg-[#ba2f20]" />
              <span>ARCHBOARD</span>
            </button>

            <span className="hidden h-px w-10 bg-[#0f1316]/40 md:block" />

            <nav className="hidden items-center gap-7 font-mono text-[11px] font-medium tracking-[0.18em] text-[#141a1d] md:flex">
              <a href="#depths" className="transition hover:text-[#ba2f20]">
                JOURNEY
              </a>
              <a href="#archive" className="transition hover:text-[#ba2f20]">
                ARCHIVE
              </a>
              <button
                onClick={() => navigate(user ? "/dashboard" : "/auth")}
                className="transition hover:text-[#ba2f20]"
              >
                WORKSPACE
              </button>
              <button
                onClick={() => handleLaunchDemo("flawed-monolith")}
                className="transition hover:text-[#ba2f20]"
              >
                DEMO
              </button>
            </nav>
          </div>

          <div className="flex items-center gap-2 font-mono text-[10px] font-medium tracking-[0.14em] text-[#0f1316] sm:gap-3.5 sm:text-[11px] sm:tracking-[0.16em]">
            <span className="hidden lg:inline">
              {coords.lat}° N &nbsp; {coords.lon}° E
            </span>
            <span className="hidden h-3.5 w-px bg-[#0f1316]/30 lg:inline-block" />
            <span className="inline-flex items-center gap-1.5">
              <span className="hidden xs:inline sm:inline">ONLINE</span>
              <span className="h-2 w-2 rounded-full bg-[#0b6771]" />
            </span>
            <span className="hidden h-3 items-end gap-[2px] sm:inline-flex" aria-hidden="true">
              <span className="animate-wave-1 h-full w-[1.5px] origin-bottom bg-[#0f1316]" />
              <span className="animate-wave-2 h-full w-[1.5px] origin-bottom bg-[#0f1316]" />
              <span className="animate-wave-3 h-full w-[1.5px] origin-bottom bg-[#0f1316]" />
              <span className="animate-wave-4 h-full w-[1.5px] origin-bottom bg-[#0f1316]" />
            </span>
            <button
              type="button"
              onClick={() => navigate(user ? "/dashboard" : "/auth")}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-[#0f1316] px-2.5 py-1 text-[10px] font-semibold tracking-[0.14em] text-[#f5f2ec] transition hover:bg-[#ba2f20] sm:px-3"
            >
              <span>{user ? "WORKSPACE" : "SIGN IN"}</span>
            </button>
            <button
              onClick={toggleTheme}
              aria-label="Toggle Abyssal Dark and Parchment Light theme"
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[#0f1316]/35 bg-[#f8f6f1]/85 px-2 py-1 text-[10px] font-semibold tracking-[0.14em] text-[#0f1316] backdrop-blur-sm transition hover:border-[#ba2f20] hover:text-[#ba2f20] sm:px-2.5 sm:tracking-[0.16em]"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isDark ? "LIGHT" : "DARK"}</span>
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="inline-flex items-center justify-center rounded-[2px] border border-[#0f1316]/35 bg-[#f8f6f1]/85 p-1.5 text-[#0f1316] backdrop-blur-sm md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <nav className="relative z-30 mx-4 mt-2 flex flex-col gap-2 rounded-[2px] border border-[#0f1316]/25 bg-[#f8f6f1]/95 p-4 font-mono text-xs font-semibold tracking-[0.18em] text-[#0f1316] shadow-xl backdrop-blur-md md:hidden">
            <a
              href="#depths"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-[#ba2f20]"
            >
              01 · JOURNEY
            </a>
            <a
              href="#archive"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-[#ba2f20]"
            >
              02 · BLUEPRINT ARCHIVE
            </a>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigate(user ? "/dashboard" : "/auth");
              }}
              className="py-1.5 text-left hover:text-[#ba2f20]"
            >
              03 · {user ? "MY WORKSPACE" : "SIGN IN / REGISTER"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleLaunchDemo("flawed-monolith");
              }}
              className="mt-1 rounded-[2px] bg-[#ba2f20] px-3 py-2 text-center text-[11px] text-white"
            >
              LAUNCH INSTANT DEMO →
            </button>
          </nav>
        )}

        {/* UPPER-LEFT EDITORIAL HERO COMPOSITION */}
        <div className="relative z-20 flex-1 px-4 pt-5 sm:px-10 sm:pt-7 md:px-14 md:pt-8">
          <div className="max-w-2xl">
            <div className="mb-2 font-mono text-[10px] font-semibold tracking-[0.22em] text-[#1c2428] sm:mb-2.5 sm:text-[11px]">
              01 / SYSTEM ATLAS
            </div>

            <h1 className="font-serif text-[clamp(2.25rem,5.2vw,4.75rem)] font-medium leading-[0.96] tracking-[-0.03em] text-[#0b0e10]">
              Simple Diagrams
              <br />
              Vast Systems
            </h1>

            <div className="mt-3.5 font-mono text-[11px] font-medium leading-[1.7] tracking-[0.04em] text-[#141a1d] sm:mt-4 sm:text-xs sm:leading-[1.75]">
              <div>One shared canvas.</div>
              <div>Live multiplayer peers.</div>
              <div>Instant static linting.</div>
              <div>Grounded Gemini reviews.</div>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3 sm:mt-6 sm:gap-5">
              <button
                onClick={() => handleLaunchDemo("flawed-monolith")}
                disabled={launching}
                className="inline-flex items-center gap-2.5 rounded-[2px] bg-[#0f1316] px-5 py-2.5 font-mono text-[10px] font-semibold tracking-[0.18em] text-[#f5f2ec] transition duration-200 hover:bg-[#ba2f20] disabled:opacity-60 sm:gap-3 sm:px-6 sm:py-3 sm:text-[11px] sm:tracking-[0.2em]"
              >
                {launching ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>OPENING SANDBOX...</span>
                  </>
                ) : (
                  <>
                    <span>BEGIN BLUEPRINT</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => navigate(user ? "/dashboard" : "/auth")}
                className="inline-flex items-center gap-2 rounded-[2px] border border-[#0f1316]/60 bg-[#f8f6f1]/85 px-4 py-2.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#0f1316] backdrop-blur-sm transition hover:border-[#ba2f20] hover:bg-[#ba2f20] hover:text-white sm:px-5 sm:py-3 sm:text-[11px] sm:tracking-[0.18em]"
              >
                <span>{user ? "MY WORKSPACE" : "SIGN IN / REGISTER"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>

              <a
                href="#depths"
                className="inline-flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#0f1316] transition hover:text-[#ba2f20] sm:text-[11px] sm:tracking-[0.18em]"
              >
                <span>EXPLORE MAP</span>
                <Circle className="h-3.5 w-3.5" />
              </a>
            </div>

            {demoError && (
              <p className="mt-3 inline-block bg-[#0f1316] px-3 py-1.5 font-mono text-xs text-[#ff8f7d]">
                {demoError}
              </p>
            )}
          </div>
        </div>

        {/* UPPER-RIGHT EDITORIAL INDEX */}
        <aside className="pointer-events-none absolute right-6 top-24 z-20 hidden flex-col items-end gap-1.5 font-mono text-[10px] font-semibold tracking-[0.22em] text-[#161d21] md:right-12 md:flex">
          <span className="mb-1 block h-px w-4 bg-[#161d21]" />
          <span>CANVAS</span>
          <span>SYNC</span>
          <span>LINTER</span>
          <span>GEMINI</span>
        </aside>

        {/* LOWER-LEFT UNDERWATER TELEMETRY (CRISP IVORY OVER DEEP ABYSSAL SCRIM) */}
        <div className="relative z-20 flex items-end justify-between px-4 pb-5 pt-4 sm:px-10 sm:pb-6 md:px-14">
          <div>
            <div className="font-mono text-[10px] font-medium leading-[1.65] tracking-[0.18em] text-[#f5f2ec] sm:text-[11px] sm:leading-[1.7] sm:tracking-[0.2em]">
              <div>BENEATH</div>
              <div>THE SURFACE</div>
              <div>EVERY BOTTLENECK</div>
              <div>MADE VISIBLE</div>
            </div>

            <button
              onClick={() => navigate(user ? "/dashboard" : "/auth")}
              className="mt-2.5 inline-flex items-center gap-2 border-b border-[#4dd2c6] pb-0.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#6ce8dc] transition hover:border-white hover:text-white sm:mt-3 sm:text-[11px] sm:tracking-[0.18em]"
            >
              <span>{user ? "OPEN MY WORKSPACE" : "SIGN IN / REGISTER"}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* LOWER-RIGHT VERTICAL DEPTH-SCALE RULER */}
          <a
            href="#depths"
            className="group hidden items-center gap-3.5 sm:flex"
          >
            <div className="flex flex-col items-end gap-2.5 font-mono text-[10px] font-medium tracking-[0.2em] text-[#d9ecef]">
              <span className="text-right font-semibold text-white transition group-hover:text-[#6ce8dc]">
                EXPLORE
                <br />
                THE DEPTHS
              </span>
              <span>10 ms</span>
              <span>100 ms</span>
              <span>DEEP AUDIT</span>
            </div>
            <div className="relative flex h-28 flex-col items-center">
              <span className="h-2.5 w-2.5 rounded-full bg-white shadow-[0_0_12px_rgba(108,232,220,0.95)]" />
              <span className="w-px flex-1 bg-gradient-to-b from-white via-[#6ce8dc]/60 to-transparent" />
            </div>
          </a>
        </div>
      </section>

      {/* SECTION 2: FULLY THEME-RESPONSIVE INTERACTIVE BLUEPRINT ARCHIVE */}
      <section
        id="depths"
        className="abyss-grid-bg relative border-t border-[var(--border-strong)] py-14 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-10 md:px-14">
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div>
              <div className="font-mono text-[10px] font-semibold tracking-[0.22em] text-sea sm:text-[11px] sm:tracking-[0.24em]">
                02 / BENEATH THE SURFACE
              </div>
              <h2 className="mt-2.5 font-serif text-3xl font-normal text-ink sm:mt-3 sm:text-5xl">
                Inspect Live Architectures Before You Deploy
              </h2>
            </div>

            <button
              onClick={() => handleLaunchDemo(activeTemplate.id)}
              disabled={launching}
              className="inline-flex w-full shrink-0 items-center justify-center gap-2.5 rounded-[2px] bg-vermilion px-4 py-3 font-mono text-[10px] font-semibold tracking-[0.16em] text-white transition hover:opacity-90 sm:w-auto sm:px-5 sm:text-[11px] sm:tracking-[0.18em]"
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>OPEN THIS BLUEPRINT IN SANDBOX</span>
            </button>
          </div>

          <div
            id="archive"
            className="no-scrollbar mt-8 flex flex-nowrap gap-2 overflow-x-auto border-b border-[var(--border-hairline)] pb-4 sm:mt-10 sm:flex-wrap sm:gap-2.5 sm:pb-5"
          >
            {STARTER_TEMPLATE_LIST.map((tpl, i) => {
              const selected = tpl.id === activeTplId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setActiveTplId(tpl.id)}
                  className={`shrink-0 rounded-[2px] border px-3.5 py-2 font-mono text-[10px] font-medium tracking-[0.12em] transition sm:px-4 sm:text-[11px] ${
                    selected
                      ? "border-sea bg-sea/15 font-semibold text-ink"
                      : "border-[var(--border-strong)] bg-surface/60 text-muted hover:border-sea hover:text-ink"
                  }`}
                >
                  0{i + 1} · {tpl.title.toUpperCase()}
                </button>
              );
            })}
          </div>

          <div className="mt-8 sm:mt-10">
            <InteractiveDepthTopology template={activeTemplate} isDark={isDark} />
          </div>

          <div className="mt-14 grid gap-6 sm:mt-20 sm:grid-cols-2 sm:gap-8 lg:grid-cols-4">
            {PILLARS.map((p) => (
              <div key={p.idx} className="border-t-2 border-[var(--border-strong)] pt-4 sm:pt-5">
                <div className="font-mono text-[11px] font-semibold tracking-[0.18em] text-sea">
                  {p.idx} / {p.label}
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-muted sm:mt-3">{p.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-[var(--border-hairline)] bg-surface py-6 sm:py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-center font-mono text-[10px] font-medium tracking-[0.14em] text-muted sm:flex-row sm:px-10 sm:text-left sm:text-[11px] sm:tracking-[0.16em] md:px-14">
          <span className="text-ink">● ARCHBOARD AI — 100% FREE STACK ($0/MO)</span>
          <span>REACT FLOW · EXPRESS · SOCKET.IO · MONGODB ATLAS M0 · GEMINI 3.5</span>
        </div>
      </footer>
    </div>
  );
}
