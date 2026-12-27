import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  LogOut,
  Mail,
  Moon,
  Plus,
  Search,
  Shield,
  Sun,
  Trash2
} from "lucide-react";
import { NODE_META, STARTER_TEMPLATE_LIST } from "@archboard/shared";
import { api } from "../services/api.js";
import { useAuthStore } from "../store/useAuthStore.js";

function MiniBoardPreview({ previewNodes = [], previewEdges = [] }) {
  if (!previewNodes.length) {
    return (
      <div className="dot-grid-bg flex h-32 items-center justify-center border border-[var(--border-strong)] font-mono text-[11px] font-medium tracking-[0.18em] text-muted">
        EMPTY CANVAS
      </div>
    );
  }

  const xs = previewNodes.map((n) => n.x);
  const ys = previewNodes.map((n) => n.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs, minX + 100);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys, minY + 100);

  const mapPoint = (x, y) => ({
    cx: 24 + ((x - minX) / (maxX - minX || 1)) * 212,
    cy: 22 + ((y - minY) / (maxY - minY || 1)) * 84
  });

  const posMap = new Map(previewNodes.map((n) => [n.id, mapPoint(n.x, n.y)]));

  return (
    <div className="dot-grid-bg relative h-32 overflow-hidden border border-[var(--border-hairline)]">
      <svg className="h-full w-full" viewBox="0 0 260 128" fill="none">
        {previewEdges.map((e, i) => {
          const s = posMap.get(e.source);
          const t = posMap.get(e.target);
          if (!s || !t) return null;
          return (
            <line
              key={i}
              x1={s.cx}
              y1={s.cy}
              x2={t.cx}
              y2={t.cy}
              stroke="var(--accent-sea)"
              strokeOpacity="0.65"
              strokeWidth="1.5"
            />
          );
        })}
        {previewNodes.map((n) => {
          const p = posMap.get(n.id);
          const accent = NODE_META[n.archType]?.accent || "#4DD2C6";
          return (
            <rect
              key={n.id}
              x={p.cx - 7}
              y={p.cy - 5}
              width="14"
              height="10"
              rx="1.5"
              fill={accent}
              fillOpacity="0.92"
            />
          );
        })}
      </svg>
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const liveUsage = useAuthStore((s) => s.liveUsage);
  const fetchMe = useAuthStore((s) => s.fetchMe);
  const verifyEmail = useAuthStore((s) => s.verifyEmail);
  const resendVerification = useAuthStore((s) => s.resendVerification);
  const logout = useAuthStore((s) => s.logout);
  const theme = useAuthStore((s) => s.theme);
  const toggleTheme = useAuthStore((s) => s.toggleTheme);

  const [boards, setBoards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [confirmDeleteRoomId, setConfirmDeleteRoomId] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyHint, setVerifyHint] = useState(
    () => (typeof sessionStorage !== "undefined" ? sessionStorage.getItem("archboard_dev_verify_code") || "" : "")
  );
  const [verifyMsg, setVerifyMsg] = useState("");

  async function loadBoards() {
    setLoading(true);
    try {
      const { data } = await api.get("/api/boards");
      setBoards(data.boards || []);
    } catch (err) {
      setError(err.response?.data?.error?.message || "Failed to load boards");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadBoards();
    fetchMe();
  }, [fetchMe]);

  async function handleCreateBoard(templateId) {
    setCreating(true);
    setError("");
    try {
      const { data } = await api.post("/api/boards", templateId ? { templateId } : {});
      navigate(`/board/${data.board.roomId}`);
    } catch (err) {
      setError(err.response?.data?.error?.message || "Could not create board");
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteBoard(e, roomId) {
    e.stopPropagation();
    if (confirmDeleteRoomId !== roomId) {
      setConfirmDeleteRoomId(roomId);
      window.setTimeout(() => {
        setConfirmDeleteRoomId((cur) => (cur === roomId ? "" : cur));
      }, 3000);
      return;
    }
    setConfirmDeleteRoomId("");
    try {
      await api.delete(`/api/boards/${roomId}`);
      setBoards((prev) => prev.filter((b) => b.roomId !== roomId));
    } catch (err) {
      setError(err.response?.data?.error?.message || "Delete failed");
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return boards;
    return boards.filter((b) => b.title.toLowerCase().includes(q));
  }, [boards, search]);

  const avgScore = useMemo(() => {
    const scored = boards.filter((b) => typeof b.lastReviewScore === "number");
    if (!scored.length) return "—";
    return Math.round(scored.reduce((s, b) => s + b.lastReviewScore, 0) / scored.length);
  }, [boards]);

  const isDark = theme === "dark";

  return (
    <div className="abyss-grid-bg min-h-screen text-ink">
      {/* Atmospheric Painterly Top Banner Strip */}
      <div className="relative overflow-hidden border-b border-[var(--border-strong)]">
        <img
          src="/hero-atlas.jpg"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-25"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: isDark
              ? "linear-gradient(180deg, rgba(4,19,25,0.80) 0%, rgba(4,19,25,0.97) 100%)"
              : "linear-gradient(180deg, rgba(237,233,224,0.82) 0%, rgba(237,233,224,0.97) 100%)"
          }}
        />

        {/* Editorial Header */}
        <header className="relative z-20 mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:h-16 sm:px-10">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-4">
            <button
              onClick={() => navigate("/")}
              className="flex shrink-0 items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.2em] text-ink sm:gap-2.5 sm:tracking-[0.24em]"
            >
              <span className="h-2.5 w-2.5 rounded-full bg-vermilion" />
              <span>ARCHBOARD</span>
            </button>
            <span className="hidden h-px w-8 bg-[var(--border-strong)] sm:block" />
            {user?.isDemo && (
              <span className="truncate rounded-[2px] border border-vermilion/60 bg-vermilion/15 px-2 py-0.5 font-mono text-[9px] font-semibold tracking-[0.12em] text-vermilion sm:px-2.5 sm:text-[10px] sm:tracking-[0.16em]">
                <span className="sm:hidden">DEMO</span>
                <span className="hidden sm:inline">DEMO SANDBOX · 24H</span>
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3.5">
            {user?.role === "admin" && (
              <button
                onClick={() => navigate("/admin")}
                aria-label="Admin Console"
                className="inline-flex items-center gap-1.5 rounded-[2px] bg-vermilion px-2 py-1.5 font-mono text-[10px] font-semibold tracking-[0.12em] text-white transition hover:opacity-90 sm:px-3 sm:text-[11px] sm:tracking-[0.14em]"
              >
                <Shield className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">ADMIN</span>
              </button>
            )}
            <span className="hidden h-3 items-end gap-[2px] sm:inline-flex" aria-hidden="true">
              <span className="animate-wave-1 h-full w-[1.5px] origin-bottom bg-sea" />
              <span className="animate-wave-2 h-full w-[1.5px] origin-bottom bg-sea" />
              <span className="animate-wave-3 h-full w-[1.5px] origin-bottom bg-sea" />
            </span>
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-surface px-2 py-1.5 font-mono text-[11px] font-semibold tracking-[0.14em] text-ink transition hover:border-sea hover:text-sea sm:px-3"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isDark ? "PARCHMENT" : "ABYSSAL"}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate("/profile")}
              title="Manage your profile, quotas & security"
              aria-label="Profile"
              className="inline-flex items-center gap-2 rounded-[2px] border border-[var(--border-strong)] bg-surface px-2.5 py-1.5 font-mono text-[11px] font-semibold tracking-[0.12em] text-ink transition hover:border-sea hover:text-sea sm:px-3"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: user?.avatarColor || "#4DD2C6" }}
              />
              <span className="hidden max-w-[130px] truncate sm:inline">
                {user?.name?.toUpperCase() || "PROFILE"}
              </span>
            </button>
            <button
              onClick={async () => {
                await logout();
                navigate("/");
              }}
              aria-label="Sign out"
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-surface px-2 py-1.5 font-mono text-[11px] font-semibold tracking-[0.14em] text-ink transition hover:border-vermilion hover:text-vermilion sm:px-3"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">EXIT</span>
            </button>
          </div>
        </header>

        {/* Editorial Title & Controls */}
        <div className="relative z-10 mx-auto flex max-w-7xl flex-col justify-between gap-5 px-4 pb-7 pt-6 sm:gap-6 sm:px-10 sm:pb-10 sm:pt-8 md:flex-row md:items-end">
          <div>
            <div className="font-mono text-[10px] font-semibold tracking-[0.18em] text-sea sm:text-[11px] sm:tracking-[0.22em]">
              ARCHITECT&apos;S ATELIER // EXPEDITION ARCHIVE
            </div>
            <h1 className="mt-2 font-serif text-3xl font-normal text-ink sm:text-5xl">
              System Blueprints
            </h1>
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 font-mono text-[10px] font-medium tracking-[0.12em] text-muted sm:gap-4 sm:text-[11px] sm:tracking-[0.14em]">
              <span>
                BOARDS: {liveUsage?.boardsOwned ?? boards.length} / {user?.quota?.maxBoards ?? 25}
              </span>
              <span className="hidden sm:inline">·</span>
              <span>
                AI REVIEWS/HR: {liveUsage?.aiReviewsUsedThisHour ?? 0} /{" "}
                {user?.quota?.maxAiReviewsPerHour ?? 10}
              </span>
              <span className="hidden sm:inline">·</span>
              <span>
                AI GEN/HR: {liveUsage?.aiGeneratesUsedThisHour ?? 0} /{" "}
                {user?.quota?.maxAiGeneratesPerHour ?? 5}
              </span>
              <span className="hidden sm:inline">·</span>
              <span>AVG SCORE: {avgScore}</span>
              <span className="hidden sm:inline">·</span>
              <span className="font-semibold text-sea">
                {liveUsage?.redis?.mode === "redis" ? "REDIS LIVE ●" : "ONLINE ●"}
              </span>
            </div>
          </div>

          <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:items-center sm:gap-3">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter archive..."
                className="w-full rounded-[2px] border border-[var(--border-strong)] bg-surface py-2.5 pl-9 pr-3.5 font-mono text-xs text-ink placeholder:text-muted/75 outline-none focus:border-sea sm:w-56"
              />
            </div>

            <button
              onClick={() => handleCreateBoard()}
              disabled={creating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[2px] bg-vermilion px-5 py-2.5 font-mono text-[11px] font-semibold tracking-[0.18em] text-white shadow-sm transition hover:opacity-90 disabled:opacity-60 sm:w-auto"
            >
              {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              <span>NEW BLUEPRINT</span>
            </button>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-10 sm:py-10">
        {user && !user.isDemo && !user.isEmailVerified && (
          <div className="mb-6 flex flex-col justify-between gap-3 border border-sea/50 bg-surface p-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-sea" />
              <div className="text-xs">
                <div className="font-semibold text-ink">
                  Verify your email ({user.email})
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-muted">
                  Enter the 6-digit Redis OTP sent to your email.
                  {verifyHint && <span className="ml-2 font-semibold text-sea">Dev code: {verifyHint}</span>}
                </div>
                {verifyMsg && (
                  <div className="mt-1 font-mono text-[11px] text-sea">{verifyMsg}</div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="6-digit code"
                className="w-28 rounded-[2px] border border-[var(--border-strong)] bg-canvas px-2.5 py-1.5 text-center font-mono text-xs tracking-[0.2em] text-ink outline-none focus:border-sea"
              />
              <button
                type="button"
                onClick={async () => {
                  try {
                    await verifyEmail({ email: user.email, code: verifyCode });
                    sessionStorage.removeItem("archboard_dev_verify_code");
                    setVerifyMsg("Email verified!");
                    setVerifyHint("");
                  } catch (e) {
                    setError(e.response?.data?.error?.message || "Invalid code");
                  }
                }}
                className="inline-flex items-center gap-1 rounded-[2px] bg-sea px-3 py-1.5 font-mono text-[10px] font-semibold text-white dark:text-[#041319]"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>VERIFY</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  try {
                    const res = await resendVerification();
                    if (res.devCode) setVerifyHint(res.devCode);
                    setVerifyMsg("Fresh 6-digit code sent.");
                  } catch (e) {
                    setError(e.response?.data?.error?.message || "Resend failed");
                  }
                }}
                className="rounded-[2px] border border-[var(--border-strong)] px-2.5 py-1.5 font-mono text-[10px] font-semibold text-ink hover:border-sea"
              >
                RESEND
              </button>
            </div>
          </div>
        )}

        {error && (
          <div className="mb-6 border-l-2 border-vermilion bg-vermilion/10 px-4 py-3 font-mono text-xs font-medium text-vermilion">
            {error}
          </div>
        )}

        {/* Boards Grid */}
        <section>
          {loading ? (
            <div className="flex items-center justify-center py-20 font-mono text-xs tracking-[0.18em] text-muted">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-sea" />
              <span>LOADING ARCHIVE...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="border border-[var(--border-strong)] bg-surface p-10 text-center">
              <p className="font-serif text-3xl text-ink">No blueprints found</p>
              <p className="mt-2 font-mono text-xs text-muted">
                Create a fresh canvas or select a starter expedition below.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((board) => (
                <div
                  key={board.roomId}
                  onClick={() => navigate(`/board/${board.roomId}`)}
                  className="atelier-panel group cursor-pointer rounded-[2px] p-4 transition duration-200 hover:-translate-y-0.5 hover:border-sea"
                >
                  <MiniBoardPreview
                    previewNodes={board.previewNodes}
                    previewEdges={board.previewEdges}
                  />

                  <div className="mt-4 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate font-serif text-xl font-medium text-ink group-hover:text-sea">
                        {board.title}
                      </h3>
                      <div className="mt-1 flex items-center gap-2 font-mono text-[11px] font-medium tracking-[0.12em] text-muted">
                        <span>{board.nodeCount} NODES</span>
                        <span>·</span>
                        <span>REV v{board.version}</span>
                        <span>·</span>
                        <span>{board.role.toUpperCase()}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {typeof board.lastReviewScore === "number" && (
                        <span className="rounded-[2px] border border-sea/50 bg-sea/15 px-2 py-0.5 font-mono text-xs font-semibold text-sea">
                          {board.lastReviewScore}
                        </span>
                      )}
                      {board.role === "owner" && (
                        <button
                          onClick={(e) => handleDeleteBoard(e, board.roomId)}
                          aria-label={`Delete ${board.title}`}
                          title={
                            confirmDeleteRoomId === board.roomId
                              ? "Click again to permanently delete"
                              : "Delete blueprint"
                          }
                          className={`rounded-[2px] px-2 py-1 font-mono text-[10px] font-semibold transition ${
                            confirmDeleteRoomId === board.roomId
                              ? "bg-vermilion text-white"
                              : "p-1.5 text-muted hover:text-vermilion"
                          }`}
                        >
                          {confirmDeleteRoomId === board.roomId ? (
                            "DELETE?"
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Starter Blueprints */}
        <section className="mt-16">
          <div className="mb-6 font-mono text-[11px] font-semibold tracking-[0.22em] text-sea">
            EXPEDITION TEMPLATES // CLONE IN ONE CLICK
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STARTER_TEMPLATE_LIST.map((tpl, idx) => {
              const isChallenge = tpl.id === "flawed-monolith";
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => handleCreateBoard(tpl.id)}
                  disabled={creating}
                  className="group flex flex-col justify-between border border-[var(--border-hairline)] border-t-2 border-t-[var(--border-strong)] bg-surface p-5 text-left transition hover:border-t-vermilion"
                >
                  <div>
                    <div className="flex items-center justify-between font-mono text-[10px] font-semibold tracking-[0.16em]">
                      <span className={isChallenge ? "text-vermilion" : "text-sea"}>
                        {isChallenge && <AlertTriangle className="mr-1 inline h-3.5 w-3.5" />}
                        0{idx + 1} · {tpl.badge.toUpperCase()}
                      </span>
                      <span className="text-muted">{tpl.nodes.length} NODES</span>
                    </div>
                    <h3 className="mt-3 font-serif text-xl font-medium text-ink group-hover:text-vermilion">
                      {tpl.title}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-muted">{tpl.subtitle}</p>
                  </div>
                  <span className="mt-5 font-mono text-[11px] font-semibold tracking-[0.16em] text-ink group-hover:text-vermilion">
                    CLONE BLUEPRINT →
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
