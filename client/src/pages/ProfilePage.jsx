import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Moon,
  Save,
  Shield,
  Sun,
  Trash2,
  User
} from "lucide-react";
import { AVATAR_COLORS } from "@archboard/shared";
import { api } from "../services/api.js";
import { useAuthStore } from "../store/useAuthStore.js";

function QuotaMeter({ label, used, max }) {
  const safeMax = Math.max(1, Number(max) || 1);
  const pct = Math.min(100, Math.round(((Number(used) || 0) / safeMax) * 100));
  return (
    <div className="rounded-[2px] border border-[var(--border-hairline)] bg-canvas p-3">
      <div className="flex items-center justify-between font-mono text-[10px] font-semibold">
        <span className="tracking-wider text-muted">{label}</span>
        <span className="text-ink">
          {used} / {max}
        </span>
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-[1px] bg-[var(--border-hairline)]">
        <div
          className={`h-full transition-all duration-300 ${
            pct >= 90 ? "bg-vermilion" : "bg-sea"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function ProfilePage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const liveUsage = useAuthStore((s) => s.liveUsage);
  const fetchMe = useAuthStore((s) => s.fetchMe);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const changePassword = useAuthStore((s) => s.changePassword);
  const logoutAllDevices = useAuthStore((s) => s.logoutAllDevices);
  const deleteOwnAccount = useAuthStore((s) => s.deleteOwnAccount);
  const verifyEmail = useAuthStore((s) => s.verifyEmail);
  const resendVerification = useAuthStore((s) => s.resendVerification);
  const theme = useAuthStore((s) => s.theme);
  const toggleTheme = useAuthStore((s) => s.toggleTheme);

  const [name, setName] = useState(user?.name || "");
  const [headline, setHeadline] = useState(user?.headline || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [avatarColor, setAvatarColor] = useState(user?.avatarColor || AVATAR_COLORS[0]);
  const [githubUrl, setGithubUrl] = useState(user?.githubUrl || "");
  const [websiteUrl, setWebsiteUrl] = useState(user?.websiteUrl || "");
  const [preferredTheme, setPreferredTheme] = useState(user?.preferredTheme || theme);

  const [savingProfile, setSavingProfile] = useState(false);
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");

  // Email verification state
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyBusy, setVerifyBusy] = useState(false);

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  // Danger zone state
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [exporting, setExporting] = useState(false);

  function flash(msg) {
    setToast(msg);
    setError("");
    window.setTimeout(() => setToast(""), 3000);
  }

  useEffect(() => {
    fetchMe().then((data) => {
      const u = data?.user;
      if (u) {
        setName(u.name || "");
        setHeadline(u.headline || "");
        setBio(u.bio || "");
        setAvatarColor(u.avatarColor || AVATAR_COLORS[0]);
        setGithubUrl(u.githubUrl || "");
        setWebsiteUrl(u.websiteUrl || "");
        setPreferredTheme(u.preferredTheme || theme);
      }
    });
  }, [fetchMe]);

  async function handleSaveProfile(e) {
    e.preventDefault();
    setSavingProfile(true);
    setError("");
    try {
      await updateProfile({
        name: name.trim(),
        headline: headline.trim(),
        bio: bio.trim(),
        avatarColor,
        githubUrl: githubUrl.trim(),
        websiteUrl: websiteUrl.trim(),
        preferredTheme
      });
      flash("PROFILE SAVED");
    } catch (err) {
      setError(err.response?.data?.error?.message || "Could not update profile");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setError("");
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match");
      return;
    }
    setSavingPassword(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      flash("PASSWORD UPDATED · OTHER SESSIONS SIGNED OUT");
    } catch (err) {
      setError(err.response?.data?.error?.message || "Password change failed");
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleExportData() {
    setExporting(true);
    setError("");
    try {
      const { data } = await api.get("/api/auth/export-data");
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `archboard-account-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      flash("ACCOUNT DATA JSON DOWNLOADED");
    } catch (err) {
      setError(err.response?.data?.error?.message || "Export failed");
    } finally {
      setExporting(false);
    }
  }

  async function handleLogoutAll() {
    await logoutAllDevices();
    navigate("/auth");
  }

  async function handleDeleteAccount(e) {
    e.preventDefault();
    setError("");
    if (deleteConfirm !== "DELETE") {
      setError('Type "DELETE" to confirm permanent deletion');
      return;
    }
    setDeletingAccount(true);
    try {
      await deleteOwnAccount({ confirmation: "DELETE", password: deletePassword });
      navigate("/");
    } catch (err) {
      setError(err.response?.data?.error?.message || "Account deletion failed");
      setDeletingAccount(false);
    }
  }

  const isDark = theme === "dark";
  const initials = (name || user?.name || "A")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="abyss-grid-bg min-h-screen text-ink">
      <header className="sticky top-0 z-30 border-b border-[var(--border-strong)] bg-[var(--bg-glass)] backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-4 sm:h-16 sm:px-10">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Link to="/dashboard" className="shrink-0 text-muted transition hover:text-ink">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="flex min-w-0 items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-ink sm:text-[11px] sm:tracking-[0.22em]">
              <User className="h-4 w-4 shrink-0 text-sea" />
              <span className="truncate sm:hidden">PROFILE</span>
              <span className="hidden truncate sm:inline">ARCHBOARD // ARCHITECT PROFILE</span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {user?.role === "admin" && (
              <Link
                to="/admin"
                className="inline-flex items-center gap-1.5 rounded-[2px] bg-vermilion px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-white sm:px-3"
              >
                <Shield className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">ADMIN</span>
              </Link>
            )}
            <button
              type="button"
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

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-10 sm:py-10">
        {/* Top Banner */}
        <div className="flex flex-col justify-between gap-4 border-b border-[var(--border-strong)] pb-5 sm:pb-6 md:flex-row md:items-end">
          <div className="flex items-start gap-3.5 sm:items-center sm:gap-4">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[2px] font-mono text-lg font-bold text-[#041319] shadow-lg sm:h-16 sm:w-16 sm:text-xl"
              style={{ backgroundColor: avatarColor }}
            >
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] sm:gap-2 sm:tracking-[0.18em]">
                <span className="break-all text-sea">{user?.email}</span>
                <span
                  className={`rounded-[2px] px-2 py-0.5 uppercase ${
                    user?.role === "admin"
                      ? "bg-vermilion text-white"
                      : "border border-[var(--border-strong)] text-ink"
                  }`}
                >
                  {user?.role || "user"}
                </span>
                {user?.isEmailVerified ? (
                  <span className="inline-flex items-center gap-1 rounded-[2px] bg-sea/15 px-2 py-0.5 text-sea">
                    <CheckCircle2 className="h-3 w-3" /> VERIFIED
                  </span>
                ) : (
                  <span className="rounded-[2px] bg-amberwarm/20 px-2 py-0.5 text-amberwarm">
                    UNVERIFIED
                  </span>
                )}
                {user?.isDemo && (
                  <span className="rounded-[2px] bg-vermilion/20 px-2 py-0.5 text-vermilion">
                    DEMO SANDBOX · 24H
                  </span>
                )}
              </div>
              <h1 className="mt-1 truncate font-serif text-2xl text-ink sm:text-4xl">
                {name || user?.name}
              </h1>
              {headline && <p className="mt-0.5 text-xs text-muted">{headline}</p>}
            </div>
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

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          {/* Left 2 Columns: Profile Form + Security */}
          <div className="space-y-6 lg:col-span-2">
            {/* Profile Details Card */}
            <form
              onSubmit={handleSaveProfile}
              className="atelier-panel space-y-4 rounded-[2px] p-4 sm:p-6"
            >
              <div className="flex items-center justify-between border-b border-[var(--border-hairline)] pb-3">
                <span className="font-mono text-[11px] font-semibold tracking-[0.18em] text-sea">
                  PUBLIC ARCHITECT IDENTITY
                </span>
                <span className="font-mono text-[10px] text-muted">
                  JOINED {user?.createdAt ? new Date(user.createdAt).toLocaleDateString() : "TODAY"}
                </span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[10px] font-semibold tracking-[0.16em] text-muted">
                    DISPLAY NAME
                  </label>
                  <input
                    required
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-sea"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] font-semibold tracking-[0.16em] text-muted">
                    ROLE / HEADLINE
                  </label>
                  <input
                    maxLength={100}
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="e.g., Distributed Systems Engineer"
                    className="mt-1.5 w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-sea"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between font-mono text-[10px] font-semibold tracking-[0.16em] text-muted">
                  <label>BIO</label>
                  <span>{bio.length}/280</span>
                </div>
                <textarea
                  rows={3}
                  maxLength={280}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share your architecture focus, cloud stack, or system design interests..."
                  className="mt-1.5 w-full resize-none rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-sea"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[10px] font-semibold tracking-[0.16em] text-muted">
                    GITHUB URL
                  </label>
                  <input
                    type="url"
                    maxLength={200}
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/username"
                    className="mt-1.5 w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 font-mono text-xs text-ink outline-none focus:border-sea"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] font-semibold tracking-[0.16em] text-muted">
                    PORTFOLIO / WEBSITE URL
                  </label>
                  <input
                    type="url"
                    maxLength={200}
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://your-portfolio.dev"
                    className="mt-1.5 w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 font-mono text-xs text-ink outline-none focus:border-sea"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-mono text-[10px] font-semibold tracking-[0.16em] text-muted">
                    COLLABORATOR CURSOR &amp; AVATAR COLOR
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {AVATAR_COLORS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => setAvatarColor(hex)}
                        aria-label={`Select color ${hex}`}
                        className={`h-7 w-7 rounded-[2px] border-2 transition ${
                          avatarColor === hex
                            ? "scale-110 border-ink shadow"
                            : "border-transparent opacity-75 hover:opacity-100"
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-mono text-[10px] font-semibold tracking-[0.16em] text-muted">
                    DEFAULT STUDIO THEME
                  </label>
                  <div className="mt-2 flex gap-2">
                    {[
                      { id: "dark", label: "Abyssal Dark" },
                      { id: "light", label: "Atelier Parchment" }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPreferredTheme(opt.id)}
                        className={`flex-1 rounded-[2px] border py-1.5 font-mono text-[10px] font-semibold tracking-wider ${
                          preferredTheme === opt.id
                            ? "border-sea bg-sea/15 text-sea"
                            : "border-[var(--border-strong)] bg-surface text-muted hover:text-ink"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-[var(--border-hairline)] pt-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex gap-3 font-mono text-[10px]">
                  {githubUrl && (
                    <a
                      href={githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-sea hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" /> GitHub
                    </a>
                  )}
                  {websiteUrl && (
                    <a
                      href={websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-sea hover:underline"
                    >
                      <ExternalLink className="h-3 w-3" /> Portfolio
                    </a>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-[2px] bg-sea px-5 py-2.5 font-mono text-[11px] font-semibold tracking-[0.16em] text-white dark:text-[#041319] disabled:opacity-50 sm:w-auto sm:py-2"
                >
                  {savingProfile ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>SAVE PROFILE</span>
                </button>
              </div>
            </form>

            {/* Password & Security Card */}
            <form
              onSubmit={handleChangePassword}
              className="atelier-panel space-y-4 rounded-[2px] p-4 sm:p-6"
            >
              <div className="flex items-center gap-2 border-b border-[var(--border-hairline)] pb-3 font-mono text-[11px] font-semibold tracking-[0.18em] text-sea">
                <KeyRound className="h-4 w-4 text-vermilion" />
                <span>PASSWORD &amp; SESSION SECURITY</span>
              </div>

              {user?.isDemo ? (
                <p className="font-mono text-xs text-muted">
                  Demo sandbox accounts expire automatically in 24h and do not support password
                  changes. Register a free permanent account to manage passwords.
                </p>
              ) : (
                <>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block font-mono text-[10px] font-semibold tracking-[0.14em] text-muted">
                        CURRENT PASSWORD
                      </label>
                      <input
                        type="password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="mt-1.5 w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-sea"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] font-semibold tracking-[0.14em] text-muted">
                        NEW PASSWORD (8+ CHARS)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="mt-1.5 w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-sea"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] font-semibold tracking-[0.14em] text-muted">
                        CONFIRM NEW PASSWORD
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="mt-1.5 w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-sea"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <span className="font-mono text-[10px] text-muted">
                      Changing your password automatically invalidates all other active devices.
                    </span>
                    <button
                      type="submit"
                      disabled={savingPassword}
                      className="inline-flex items-center gap-2 rounded-[2px] border border-sea bg-sea/10 px-4 py-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-sea transition hover:bg-sea hover:text-white dark:hover:text-[#041319]"
                    >
                      {savingPassword ? "UPDATING..." : "UPDATE PASSWORD"}
                    </button>
                  </div>
                </>
              )}
            </form>

            {/* Danger Zone: Self-Delete Account */}
            {user?.role !== "admin" && (
              <form
                onSubmit={handleDeleteAccount}
                className="atelier-panel space-y-4 rounded-[2px] border-vermilion/50 p-4 sm:p-6"
              >
                <div className="flex items-center gap-2 border-b border-vermilion/30 pb-3 font-mono text-[11px] font-semibold tracking-[0.18em] text-vermilion">
                  <AlertTriangle className="h-4 w-4" />
                  <span>DANGER ZONE // PERMANENT ACCOUNT DELETION</span>
                </div>
                <p className="text-xs leading-relaxed text-muted">
                  Permanently deletes your account, all owned architecture blueprints, snapshots,
                  and AI review history. This action cannot be undone.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    value={deleteConfirm}
                    onChange={(e) => setDeleteConfirm(e.target.value)}
                    placeholder='Type "DELETE" to confirm'
                    className="rounded-[2px] border border-vermilion/50 bg-surface px-3 py-2 font-mono text-xs text-ink outline-none focus:border-vermilion"
                  />
                  {!user?.isDemo && (
                    <input
                      type="password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder="Confirm your password"
                      className="rounded-[2px] border border-vermilion/50 bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-vermilion"
                    />
                  )}
                </div>
                <button
                  type="submit"
                  disabled={deletingAccount || deleteConfirm !== "DELETE"}
                  className="inline-flex items-center gap-2 rounded-[2px] bg-vermilion px-4 py-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-white disabled:opacity-45"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{deletingAccount ? "DELETING..." : "DELETE MY ACCOUNT"}</span>
                </button>
              </form>
            )}
          </div>

          {/* Right Column: Live Quotas, Email Verification, Portability & Global Logout */}
          <div className="space-y-6">
            {/* Live Quotas */}
            <div className="atelier-panel space-y-3 rounded-[2px] p-5">
              <div className="border-b border-[var(--border-hairline)] pb-2.5 font-mono text-[11px] font-semibold tracking-[0.16em] text-sea">
                LIVE ACCOUNT QUOTAS (REDIS)
              </div>
              <QuotaMeter
                label="OWNED BLUEPRINTS"
                used={liveUsage?.boardsOwned ?? 0}
                max={user?.quota?.maxBoards ?? 25}
              />
              <QuotaMeter
                label="AI REVIEWS / HOUR"
                used={liveUsage?.aiReviewsUsedThisHour ?? 0}
                max={user?.quota?.maxAiReviewsPerHour ?? 10}
              />
              <QuotaMeter
                label="AI GENERATIONS / HOUR"
                used={liveUsage?.aiGeneratesUsedThisHour ?? 0}
                max={user?.quota?.maxAiGeneratesPerHour ?? 5}
              />
              <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[10px]">
                <div className="rounded-[2px] border border-[var(--border-hairline)] bg-canvas p-2.5">
                  <div className="text-muted">SHARED WITH YOU</div>
                  <div className="mt-1 text-base font-bold text-ink">
                    {liveUsage?.sharedBoardsCount ?? 0}
                  </div>
                </div>
                <div className="rounded-[2px] border border-[var(--border-hairline)] bg-canvas p-2.5">
                  <div className="text-muted">LIFETIME AI AUDITS</div>
                  <div className="mt-1 text-base font-bold text-sea">
                    {user?.usage?.totalAiReviews ?? 0}
                  </div>
                </div>
              </div>
            </div>

            {/* Email Verification Helper (if unverified) */}
            {!user?.isEmailVerified && !user?.isDemo && (
              <div className="atelier-panel space-y-3 rounded-[2px] border-amberwarm/60 p-5">
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.14em] text-amberwarm">
                  <Mail className="h-4 w-4" />
                  <span>VERIFY YOUR EMAIL</span>
                </div>
                <div className="flex gap-2">
                  <input
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="6-digit OTP"
                    className="w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 font-mono text-xs tracking-[0.22em] text-ink outline-none focus:border-sea"
                  />
                  <button
                    type="button"
                    disabled={verifyBusy || verifyCode.length !== 6}
                    onClick={async () => {
                      setVerifyBusy(true);
                      try {
                        await verifyEmail({ email: user.email, code: verifyCode });
                        setVerifyCode("");
                        flash("EMAIL VERIFIED");
                      } catch (err) {
                        setError(err.response?.data?.error?.message || "Invalid code");
                      } finally {
                        setVerifyBusy(false);
                      }
                    }}
                    className="rounded-[2px] bg-sea px-3 py-2 font-mono text-[10px] font-semibold text-white dark:text-[#041319] disabled:opacity-50"
                  >
                    VERIFY
                  </button>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await resendVerification();
                    flash("6-DIGIT CODE SENT TO YOUR EMAIL");
                  }}
                  className="font-mono text-[10px] font-semibold text-sea hover:underline"
                >
                  RESEND VERIFICATION CODE →
                </button>
              </div>
            )}

            {/* Session Control & Data Portability */}
            <div className="atelier-panel space-y-3 rounded-[2px] p-5">
              <div className="border-b border-[var(--border-hairline)] pb-2.5 font-mono text-[11px] font-semibold tracking-[0.16em] text-sea">
                SESSIONS &amp; DATA PORTABILITY
              </div>
              <button
                type="button"
                disabled={exporting}
                onClick={handleExportData}
                className="flex w-full items-center justify-center gap-2 rounded-[2px] border border-[var(--border-strong)] bg-surface py-2.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-ink transition hover:border-sea hover:text-sea"
              >
                <Download className="h-3.5 w-3.5" />
                <span>{exporting ? "PREPARING EXPORT..." : "EXPORT MY DATA (JSON)"}</span>
              </button>
              <button
                type="button"
                onClick={handleLogoutAll}
                className="flex w-full items-center justify-center gap-2 rounded-[2px] border border-vermilion/60 bg-vermilion/10 py-2.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-vermilion transition hover:bg-vermilion hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>SIGN OUT ALL DEVICES</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
