import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  Ban,
  BookOpen,
  CheckCircle2,
  Database,
  ExternalLink,
  FileClock,
  Loader2,
  Moon,
  Save,
  Search,
  Shield,
  Sun,
  Trash2,
  Users
} from "lucide-react";
import { API_BASE_URL, api } from "../services/api.js";
import { useAuthStore } from "../store/useAuthStore.js";

export function AdminPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const theme = useAuthStore((s) => s.theme);
  const toggleTheme = useAuthStore((s) => s.toggleTheme);

  const [tab, setTab] = useState("users"); // users | boards | audit
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [boards, setBoards] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [search, setSearch] = useState("");
  const [draftQuotas, setDraftQuotas] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  function flash(msg) {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2600);
  }

  async function loadAll(q = "") {
    setLoading(true);
    setError("");
    try {
      const [ovRes, usersRes, boardsRes, auditRes] = await Promise.all([
        api.get("/api/admin/overview"),
        api.get(`/api/admin/users${q ? `?q=${encodeURIComponent(q)}` : ""}`),
        api.get("/api/admin/boards"),
        api.get("/api/admin/audit-logs")
      ]);
      setOverview(ovRes.data.overview);
      const userList = usersRes.data.users || [];
      setUsers(userList);
      setBoards(boardsRes.data.boards || []);
      setAuditLogs(auditRes.data.logs || []);

      const initDrafts = {};
      for (const u of userList) {
        initDrafts[u.id] = { ...u.quota };
      }
      setDraftQuotas(initDrafts);
    } catch (err) {
      setError(err.response?.data?.error?.message || "Admin privileges required to view console");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user?.role === "admin") {
      loadAll();
    } else {
      setLoading(false);
    }
  }, [user?.role]);

  if (user?.role !== "admin") {
    return (
      <div className="abyss-grid-bg flex min-h-screen items-center justify-center p-6">
        <div className="atelier-panel max-w-md rounded-[2px] p-8 text-center">
          <div className="font-mono text-[11px] font-semibold tracking-[0.2em] text-vermilion">
            403 // ADMIN ONLY
          </div>
          <h1 className="mt-2 font-serif text-3xl text-ink">Administrator Access Required</h1>
          <p className="mt-2 text-sm text-muted">
            Sign in with the configured administrator email to manage users and per-user quotas.
          </p>
          <Link
            to="/dashboard"
            className="mt-6 inline-flex items-center gap-2 rounded-[2px] bg-vermilion px-5 py-2.5 font-mono text-[11px] font-semibold tracking-[0.18em] text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>BACK TO DASHBOARD</span>
          </Link>
        </div>
      </div>
    );
  }

  async function handleSaveQuota(userId) {
    const q = draftQuotas[userId];
    if (!q) return;
    setBusyId(userId);
    setError("");
    try {
      await api.patch(`/api/admin/users/${userId}/quota`, {
        maxBoards: Number(q.maxBoards),
        maxAiReviewsPerHour: Number(q.maxAiReviewsPerHour),
        maxAiGeneratesPerHour: Number(q.maxAiGeneratesPerHour),
        maxSnapshotsPerBoard: Number(q.maxSnapshotsPerBoard)
      });
      flash("USER QUOTA UPDATED");
      await loadAll(search);
    } catch (err) {
      setError(err.response?.data?.error?.message || "Failed to update quota");
    } finally {
      setBusyId("");
    }
  }

  async function handleToggleStatus(targetUser, patch) {
    setBusyId(targetUser.id);
    setError("");
    try {
      await api.patch(`/api/admin/users/${targetUser.id}/status`, patch);
      flash("USER STATUS UPDATED");
      await loadAll(search);
    } catch (err) {
      setError(err.response?.data?.error?.message || "Status update failed");
    } finally {
      setBusyId("");
    }
  }

  async function handleDeleteUser(targetUser) {
    setBusyId(targetUser.id);
    setError("");
    try {
      await api.delete(`/api/admin/users/${targetUser.id}`);
      flash(`DELETED ${targetUser.email}`);
      await loadAll(search);
    } catch (err) {
      setError(err.response?.data?.error?.message || "Delete failed");
    } finally {
      setBusyId("");
    }
  }

  const isDark = theme === "dark";

  return (
    <div className="abyss-grid-bg min-h-screen text-ink">
      <header className="sticky top-0 z-30 border-b border-[var(--border-strong)] bg-[var(--bg-glass)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 px-4 sm:h-16 sm:px-10">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Link to="/dashboard" className="shrink-0 text-muted transition hover:text-ink">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex min-w-0 items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-ink sm:text-[11px] sm:tracking-[0.22em]">
              <Shield className="h-4 w-4 shrink-0 text-vermilion" />
              <span className="truncate sm:hidden">ADMIN</span>
              <span className="hidden truncate sm:inline">ARCHBOARD // ADMIN CONSOLE</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <a
              href={`${API_BASE_URL}/api/docs`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-sea/60 bg-sea/10 px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-sea transition hover:bg-sea hover:text-white dark:hover:text-[#041319] sm:px-3"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">API DOCS</span>
            </a>
            <span className="hidden font-mono text-[11px] font-medium text-sea md:inline">
              {user.email}
            </span>
            <button
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-surface px-2.5 py-1.5 font-mono text-[11px] font-semibold text-ink hover:border-sea sm:px-3"
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isDark ? "PARCHMENT" : "ABYSSAL"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-10 sm:py-10">
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-strong)] pb-5 sm:pb-6 md:flex-row md:items-end">
          <div>
            <div className="font-mono text-[10px] font-semibold tracking-[0.16em] text-sea sm:text-[11px] sm:tracking-[0.22em]">
              PLATFORM GOVERNANCE · REDIS SHORT-SERVICES · USER QUOTAS
            </div>
            <h1 className="mt-2 font-serif text-3xl text-ink sm:text-5xl">
              User &amp; Quota Management
            </h1>
          </div>

          {toast && (
            <div className="rounded-[2px] border border-sea bg-sea/15 px-4 py-2 font-mono text-xs font-semibold text-sea">
              ✓ {toast}
            </div>
          )}
        </div>

        {error && (
          <div className="mt-6 border-l-2 border-vermilion bg-vermilion/10 px-4 py-3 font-mono text-xs font-medium text-vermilion">
            {error}
          </div>
        )}

        {/* KPI Cards */}
        {overview && (
          <>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-8 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
              {[
                { label: "TOTAL USERS", value: overview.totalUsers, sub: `${overview.verifiedUsers} verified · ${overview.demoUsers} demo` },
                { label: "TOTAL BOARDS", value: overview.totalBoards, sub: "MongoDB Atlas M0" },
                { label: "AI REVIEWS", value: overview.totalReviews, sub: overview.aiConfigured ? "Gemini 3.5 Live" : "Static Fallback" },
                { label: "REDIS SERVICE", value: overview.redis?.mode === "redis" ? "REDIS" : "MEM-TTL", sub: overview.sre?.realtime?.redisPubSubActive ? "Pub/Sub + Cache ●" : overview.redis?.connected ? "Connected ●" : "Offline" },
                {
                  label: "EMAIL DELIVERY",
                  value:
                    overview.emailTransport === "https-relay"
                      ? "HTTPS RELAY"
                      : overview.emailConfigured
                        ? "SMTP"
                        : "DEV LOG",
                  sub: overview.adminEmail
                }
              ].map((k) => (
                <div
                  key={k.label}
                  className="atelier-panel rounded-[2px] p-4"
                >
                  <div className="font-mono text-[10px] font-semibold tracking-[0.18em] text-sea">
                    {k.label}
                  </div>
                  <div className="mt-2 font-serif text-3xl text-ink">{k.value}</div>
                  <div className="mt-1 truncate font-mono text-[10px] text-muted">{k.sub}</div>
                </div>
              ))}
            </div>

            {/* Live SRE Observability Strip */}
            {overview.sre && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-[var(--border-strong)] bg-surface px-4 py-2.5 font-mono text-[11px]">
                <div className="flex items-center gap-2 font-semibold text-sea">
                  <Activity className="h-3.5 w-3.5 text-vermilion" />
                  <span>LIVE SRE TELEMETRY</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-ink">
                  <span>REQ: <strong>{overview.sre.httpRequestsTotal}</strong></span>
                  <span>p50: <strong>{overview.sre.latencyP50Ms}ms</strong></span>
                  <span>p95: <strong>{overview.sre.latencyP95Ms}ms</strong></span>
                  <span>ERR: <strong>{overview.sre.errorRatePct}%</strong></span>
                  <span>AI CACHE HIT: <strong className="text-sea">{overview.sre.aiCacheHitRatioPct}%</strong></span>
                  <span>WS ROOMS: <strong>{overview.sre.realtime?.activeRooms || 0}</strong></span>
                  <span>HEAP: <strong>{overview.sre.heapUsedMb} MB</strong></span>
                </div>
              </div>
            )}
          </>
        )}

        {/* Tabs + Search */}
        <div className="mt-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab("users")}
              className={`inline-flex items-center gap-2 rounded-[2px] border px-4 py-2 font-mono text-[11px] font-semibold tracking-[0.16em] ${
                tab === "users"
                  ? "border-sea bg-sea/15 text-ink"
                  : "border-[var(--border-strong)] bg-surface text-muted hover:text-ink"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>USERS &amp; QUOTAS ({users.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("boards")}
              className={`inline-flex items-center gap-2 rounded-[2px] border px-4 py-2 font-mono text-[11px] font-semibold tracking-[0.16em] ${
                tab === "boards"
                  ? "border-sea bg-sea/15 text-ink"
                  : "border-[var(--border-strong)] bg-surface text-muted hover:text-ink"
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              <span>ALL BOARDS ({boards.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("audit")}
              className={`inline-flex items-center gap-2 rounded-[2px] border px-4 py-2 font-mono text-[11px] font-semibold tracking-[0.16em] ${
                tab === "audit"
                  ? "border-sea bg-sea/15 text-ink"
                  : "border-[var(--border-strong)] bg-surface text-muted hover:text-ink"
              }`}
            >
              <FileClock className="h-3.5 w-3.5" />
              <span>AUDIT TRAIL ({auditLogs.length})</span>
            </button>
          </div>

          {tab === "users" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                loadAll(search);
              }}
              className="flex w-full gap-2 sm:w-auto"
            >
              <div className="relative flex-1 sm:flex-initial">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search user email or name..."
                  className="w-full rounded-[2px] border border-[var(--border-strong)] bg-surface py-2 pl-9 pr-3 font-mono text-xs text-ink outline-none focus:border-sea sm:w-60"
                />
              </div>
              <button
                type="submit"
                className="shrink-0 rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 font-mono text-[11px] font-semibold text-ink hover:border-sea"
              >
                SEARCH
              </button>
            </form>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-5 w-5 animate-spin text-sea" />
          </div>
        ) : tab === "users" ? (
          <div className="mt-6 overflow-x-auto border border-[var(--border-strong)] bg-surface">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-strong)] font-mono text-[10px] tracking-[0.16em] text-muted">
                  <th className="p-3.5">USER</th>
                  <th className="p-3.5">STATUS</th>
                  <th className="p-3.5">LIVE USAGE</th>
                  <th className="p-3.5">BOARDS CAP</th>
                  <th className="p-3.5">AI REVIEWS/HR</th>
                  <th className="p-3.5">AI GEN/HR</th>
                  <th className="p-3.5 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const q = draftQuotas[u.id] || u.quota;
                  const isSelf = u.id === user.id;
                  return (
                    <tr
                      key={u.id}
                      className="border-b border-[var(--border-hairline)] transition hover:bg-[var(--bg-elevated)]"
                    >
                      <td className="p-3.5">
                        <div className="font-semibold text-ink">{u.name}</div>
                        <div className="font-mono text-[11px] text-muted">{u.email}</div>
                      </td>
                      <td className="p-3.5">
                        <div className="flex flex-wrap gap-1.5 font-mono text-[10px] font-semibold">
                          <span
                            className={`rounded-[2px] px-2 py-0.5 uppercase ${
                              u.role === "admin"
                                ? "bg-vermilion text-white"
                                : "border border-[var(--border-strong)] text-ink"
                            }`}
                          >
                            {u.role}
                          </span>
                          {u.isEmailVerified ? (
                            <span className="rounded-[2px] bg-sea/15 px-2 py-0.5 text-sea">
                              VERIFIED
                            </span>
                          ) : (
                            <span className="rounded-[2px] bg-amberwarm/20 px-2 py-0.5 text-amberwarm">
                              UNVERIFIED
                            </span>
                          )}
                          {u.isSuspended && (
                            <span className="rounded-[2px] bg-vermilion/20 px-2 py-0.5 text-vermilion">
                              SUSPENDED
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5 font-mono text-[11px] text-muted">
                        <div>Boards: {u.boardsOwned}</div>
                        <div>Reviews/hr: {u.liveHourlyUsage?.aiReviews || 0} (total {u.usage?.totalAiReviews || 0})</div>
                        <div>Gen/hr: {u.liveHourlyUsage?.aiGenerates || 0}</div>
                      </td>
                      <td className="p-3.5">
                        <input
                          type="number"
                          min={1}
                          max={500}
                          value={q.maxBoards}
                          onChange={(e) =>
                            setDraftQuotas((prev) => ({
                              ...prev,
                              [u.id]: { ...q, maxBoards: e.target.value }
                            }))
                          }
                          className="w-20 rounded-[2px] border border-[var(--border-strong)] bg-canvas px-2 py-1 font-mono text-xs text-ink"
                        />
                      </td>
                      <td className="p-3.5">
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={q.maxAiReviewsPerHour}
                          onChange={(e) =>
                            setDraftQuotas((prev) => ({
                              ...prev,
                              [u.id]: { ...q, maxAiReviewsPerHour: e.target.value }
                            }))
                          }
                          className="w-20 rounded-[2px] border border-[var(--border-strong)] bg-canvas px-2 py-1 font-mono text-xs text-ink"
                        />
                      </td>
                      <td className="p-3.5">
                        <input
                          type="number"
                          min={0}
                          max={200}
                          value={q.maxAiGeneratesPerHour}
                          onChange={(e) =>
                            setDraftQuotas((prev) => ({
                              ...prev,
                              [u.id]: { ...q, maxAiGeneratesPerHour: e.target.value }
                            }))
                          }
                          className="w-20 rounded-[2px] border border-[var(--border-strong)] bg-canvas px-2 py-1 font-mono text-xs text-ink"
                        />
                      </td>
                      <td className="p-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => handleSaveQuota(u.id)}
                            title="Save custom user quota"
                            className="inline-flex items-center gap-1 rounded-[2px] bg-sea px-2.5 py-1 font-mono text-[10px] font-semibold text-white dark:text-[#041319]"
                          >
                            <Save className="h-3 w-3" />
                            <span>QUOTA</span>
                          </button>
                          {!u.isEmailVerified && (
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() => handleToggleStatus(u, { isEmailVerified: true })}
                              title="Verify email manually"
                              className="rounded-[2px] border border-sea/60 p-1.5 text-sea hover:bg-sea/15"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={() =>
                                  handleToggleStatus(u, { isSuspended: !u.isSuspended })
                                }
                                title={u.isSuspended ? "Unsuspend user" : "Suspend user"}
                                className="rounded-[2px] border border-[var(--border-strong)] p-1.5 text-ink hover:border-vermilion hover:text-vermilion"
                              >
                                <Ban className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={busyId === u.id}
                                onClick={() => handleDeleteUser(u)}
                                title="Delete user and boards"
                                className="rounded-[2px] border border-[var(--border-strong)] p-1.5 text-muted hover:border-vermilion hover:text-vermilion"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : tab === "boards" ? (
          <div className="mt-6 overflow-x-auto border border-[var(--border-strong)] bg-surface">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-strong)] font-mono text-[10px] tracking-[0.16em] text-muted">
                  <th className="p-3.5">BLUEPRINT</th>
                  <th className="p-3.5">OWNER</th>
                  <th className="p-3.5">SIZE / REV</th>
                  <th className="p-3.5">AI SCORE</th>
                  <th className="p-3.5 text-right">OPEN</th>
                </tr>
              </thead>
              <tbody>
                {boards.map((b) => (
                  <tr
                    key={b.id}
                    className="border-b border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]"
                  >
                    <td className="p-3.5">
                      <div className="font-semibold text-ink">{b.title}</div>
                      <div className="font-mono text-[10px] text-muted">{b.roomId}</div>
                    </td>
                    <td className="p-3.5 font-mono text-[11px] text-muted">
                      {b.owner?.email || "—"}
                    </td>
                    <td className="p-3.5 font-mono text-[11px] text-muted">
                      {b.nodeCount} nodes · {b.edgeCount} edges · v{b.version}
                    </td>
                    <td className="p-3.5 font-mono text-xs font-semibold text-sea">
                      {typeof b.lastReviewScore === "number" ? `${b.lastReviewScore}/100` : "—"}
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => navigate(`/board/${b.roomId}`)}
                        className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--border-strong)] px-2.5 py-1 font-mono text-[10px] font-semibold text-ink hover:border-sea hover:text-sea"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>OPEN</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto border border-[var(--border-strong)] bg-surface">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-strong)] font-mono text-[10px] tracking-[0.16em] text-muted">
                  <th className="p-3.5">TIMESTAMP</th>
                  <th className="p-3.5">ACTION</th>
                  <th className="p-3.5">ACTOR</th>
                  <th className="p-3.5">DETAILS</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-8 text-center font-mono text-xs text-muted">
                      No governance or security audit events recorded yet (30-day automatic TTL).
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="border-b border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]"
                    >
                      <td className="whitespace-nowrap p-3.5 font-mono text-[10px] text-muted">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`rounded-[2px] px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            log.action.startsWith("SECURITY")
                              ? "bg-vermilion/20 text-vermilion"
                              : "bg-sea/15 text-sea"
                          }`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="p-3.5 font-mono text-[11px] text-ink">{log.actorEmail}</td>
                      <td className="p-3.5 text-xs text-ink">{log.summary}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
