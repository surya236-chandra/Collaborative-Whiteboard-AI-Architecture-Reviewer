import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, Mail, Moon, Sparkles, Sun } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore.js";

export function AuthPage() {
  const [mode, setMode] = useState("login"); // login | register | otp
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [devCodeHint, setDevCodeHint] = useState("");
  const [infoMsg, setInfoMsg] = useState("");
  const [localError, setLocalError] = useState("");

  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const requestEmailOtp = useAuthStore((s) => s.requestEmailOtp);
  const verifyEmailOtp = useAuthStore((s) => s.verifyEmailOtp);
  const demoLogin = useAuthStore((s) => s.demoLogin);
  const isSubmitting = useAuthStore((s) => s.isSubmitting);
  const theme = useAuthStore((s) => s.theme);
  const toggleTheme = useAuthStore((s) => s.toggleTheme);

  const redirectTo = location.state?.from || "/dashboard";

  async function handleSubmit(e) {
    e.preventDefault();
    setLocalError("");
    setInfoMsg("");
    try {
      if (mode === "register") {
        const res = await register({ name, email, password });
        if (res.emailVerification?.devCode) {
          sessionStorage.setItem("archboard_dev_verify_code", res.emailVerification.devCode);
        }
        navigate(redirectTo, { replace: true });
      } else if (mode === "login") {
        await login({ email, password });
        navigate(redirectTo, { replace: true });
      } else if (mode === "otp") {
        if (!otpSent) {
          const data = await requestEmailOtp(email);
          setOtpSent(true);
          setInfoMsg(data.message || "6-digit code sent to your email.");
          if (data.devCode) setDevCodeHint(data.devCode);
        } else {
          await verifyEmailOtp({ email, code: otpCode });
          navigate(redirectTo, { replace: true });
        }
      }
    } catch (err) {
      setLocalError(err.message);
    }
  }

  async function handleDemo() {
    setLocalError("");
    try {
      await demoLogin();
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setLocalError(err.message);
    }
  }

  return (
    <div className="grid min-h-[100dvh] bg-canvas text-ink lg:grid-cols-12">
      {/* Left Full-Bleed Painterly Split Visual */}
      <div className="relative hidden overflow-hidden lg:col-span-6 lg:flex lg:flex-col lg:justify-between">
        <img
          src="/hero-atlas.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#ede9e0]/72 via-transparent to-[#031016]/92" />

        <div className="relative z-10 p-10">
          <Link
            to="/"
            className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.2em] text-[#0f1316] hover:text-[#ba2f20]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>BACK TO ATLAS</span>
          </Link>

          <h1 className="mt-10 font-serif text-5xl leading-[0.98] text-[#0b0e10]">
            Draw together.
            <br />
            <span className="italic">Reveal the depths.</span>
          </h1>
        </div>

        <div className="relative z-10 p-10 font-mono text-[11px] font-medium leading-[1.85] tracking-[0.16em] text-[#f5f2ec]">
          <div>EMAIL OTP · 6-DIGIT REDIS TTL AUTHENTICATION</div>
          <div>PER-USER QUOTAS · ADMIN MANAGEMENT CONSOLE</div>
        </div>
      </div>

      {/* Right Theme-Adaptive Atelier Form */}
      <div className="abyss-grid-bg relative flex flex-col justify-center px-4 py-6 sm:px-6 sm:py-12 lg:col-span-6 lg:items-center">
        <div className="mb-6 flex w-full items-center justify-between lg:hidden">
          <Link
            to="/"
            className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.18em] text-muted hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>BACK TO ATLAS</span>
          </Link>
          <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-surface px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-ink transition hover:border-sea hover:text-sea"
          >
            {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{theme === "dark" ? "LIGHT" : "DARK"}</span>
          </button>
        </div>

        <button
          onClick={toggleTheme}
          aria-label="Toggle theme"
          className="absolute right-6 top-6 hidden items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-1.5 font-mono text-[11px] font-semibold tracking-[0.14em] text-ink transition hover:border-sea hover:text-sea lg:inline-flex"
        >
          {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          <span>{theme === "dark" ? "PARCHMENT" : "ABYSSAL"}</span>
        </button>

        <div className="mx-auto w-full max-w-md">
          <div className="border-b border-[var(--border-strong)] pb-4 sm:pb-5">
            <div className="font-mono text-[10px] font-semibold tracking-[0.2em] text-sea sm:text-[11px]">
              ARCHBOARD // STUDIO ACCESS
            </div>
            <h2 className="mt-2 font-serif text-3xl text-ink sm:text-4xl">
              {mode === "login"
                ? "Welcome back"
                : mode === "register"
                  ? "Create workspace"
                  : "Email OTP Sign-In"}
            </h2>

            <div className="mt-4 flex gap-4 font-mono text-[10px] font-semibold tracking-[0.14em] sm:gap-5 sm:text-[11px] sm:tracking-[0.15em]">
              {[
                { id: "login", label: "SIGN IN" },
                { id: "register", label: "REGISTER" },
                { id: "otp", label: "EMAIL OTP" }
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setMode(t.id);
                    setLocalError("");
                    setInfoMsg("");
                    setOtpSent(false);
                    setDevCodeHint("");
                  }}
                  className={`pb-1 transition ${
                    mode === t.id
                      ? "border-b-2 border-vermilion text-ink"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleDemo}
            disabled={isSubmitting}
            className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-[2px] bg-vermilion px-5 py-3.5 font-mono text-[11px] font-semibold tracking-[0.18em] text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>LAUNCH INSTANT DEMO SANDBOX</span>
          </button>

          <div className="my-6 flex items-center gap-3 font-mono text-[11px] font-medium tracking-[0.16em] text-muted">
            <span className="h-px flex-1 bg-[var(--border-strong)]" />
            <span>{mode === "otp" ? "PASSWORDLESS EMAIL CODE" : "OR EMAIL CREDENTIALS"}</span>
            <span className="h-px flex-1 bg-[var(--border-strong)]" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.16em] text-ink">
                  FULL NAME
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Surya Chandra"
                  className="w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 outline-none transition focus:border-sea"
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.16em] text-ink">
                EMAIL ADDRESS
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="suryachandra2362000@gmail.com"
                className="w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 outline-none transition focus:border-sea"
              />
            </div>

            {mode !== "otp" && (
              <div>
                <label className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.16em] text-ink">
                  PASSWORD
                </label>
                <input
                  type="password"
                  required
                  minLength={mode === "register" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "register" ? "At least 8 characters" : "••••••••"}
                  className="w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-muted/70 outline-none transition focus:border-sea"
                />
              </div>
            )}

            {mode === "otp" && otpSent && (
              <div>
                <label className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.16em] text-ink">
                  6-DIGIT EMAIL CODE
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  pattern="\d{6}"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="123456"
                  className="w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-ink outline-none focus:border-sea"
                />
              </div>
            )}

            {infoMsg && (
              <div className="border-l-2 border-sea bg-sea/10 px-3.5 py-2.5 font-mono text-xs text-ink">
                <div>{infoMsg}</div>
                {devCodeHint && (
                  <div className="mt-1 font-semibold text-sea">
                    DEV MODE CODE (SMTP unconfigured): {devCodeHint}
                  </div>
                )}
              </div>
            )}

            {localError && (
              <div className="border-l-2 border-vermilion bg-vermilion/10 px-3.5 py-2.5 font-mono text-xs font-medium text-vermilion">
                {localError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-[2px] bg-ink px-5 py-3.5 font-mono text-[11px] font-semibold tracking-[0.18em] text-canvas transition hover:bg-sea hover:text-white disabled:opacity-60"
            >
              {isSubmitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : mode === "otp" ? (
                <Mail className="h-4 w-4" />
              ) : null}
              <span>
                {mode === "login"
                  ? "SIGN IN TO STUDIO"
                  : mode === "register"
                    ? "CREATE ACCOUNT & SEND CODE"
                    : otpSent
                      ? "VERIFY 6-DIGIT CODE"
                      : "SEND 6-DIGIT EMAIL CODE"}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
