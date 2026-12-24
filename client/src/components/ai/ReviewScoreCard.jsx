export function ReviewScoreCard({ review, scoreHistory = [] }) {
  if (!review) return null;

  const score = Math.max(0, Math.min(100, Number(review.score) || 0));
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;

  const strokeColor =
    score >= 80
      ? "var(--accent-sea)"
      : score >= 60
        ? "rgb(var(--accent-amber-rgb))"
        : "var(--accent-vermilion)";

  const providerLabel =
    review.provider === "static-fallback"
      ? "STATIC LINTER FALLBACK"
      : review.provider === "gemini-2.5-flash-lite"
        ? "GEMINI 2.5 FLASH-LITE"
        : "GEMINI 2.5 FLASH";

  // Build SVG sparkline points
  const points = scoreHistory.slice(-8);
  const sparkCoords = points.map((p, idx) => {
    const x = points.length <= 1 ? 65 : 8 + (idx / (points.length - 1)) * 114;
    const y = 42 - (Math.max(0, Math.min(100, p.score)) / 100) * 32;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  return (
    <div className="rounded-[2px] border border-[var(--border-strong)] bg-surface p-3.5">
      <div className="flex items-center justify-between gap-3">
        {/* Radial Score Ring */}
        <div className="flex items-center gap-3">
          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
            <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke="var(--border-hairline)"
                strokeWidth="5"
              />
              <circle
                cx="32"
                cy="32"
                r={radius}
                fill="none"
                stroke={strokeColor}
                strokeWidth="5"
                strokeLinecap="square"
                strokeDasharray={circumference}
                strokeDashoffset={offset}
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute text-center">
              <div className="font-mono text-lg font-bold leading-none text-ink">{score}</div>
              <div className="font-mono text-[9px] text-muted">/100</div>
            </div>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="rounded-[2px] border border-sea/50 bg-sea/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold tracking-wider text-sea">
                {providerLabel}
              </span>
              {review.cached && (
                <span className="rounded-[2px] border border-[var(--border-strong)] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-muted">
                  SHA-256 CACHE
                </span>
              )}
            </div>
            <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-muted">
              FOCUS: {review.focusMode}
            </div>
          </div>
        </div>

        {/* Score Progression Sparkline */}
        {points.length >= 2 && (
          <div className="hidden shrink-0 sm:block">
            <div className="text-right font-mono text-[9px] tracking-wider text-muted">TREND</div>
            <svg width="130" height="48" viewBox="0 0 130 48" fill="none">
              <polyline
                points={sparkCoords.join(" ")}
                fill="none"
                stroke="var(--accent-sea)"
                strokeWidth="2"
              />
              {points.map((p, idx) => {
                const [cx, cy] = sparkCoords[idx].split(",");
                return (
                  <circle
                    key={p.id || idx}
                    cx={cx}
                    cy={cy}
                    r="2.8"
                    fill="var(--accent-vermilion)"
                  />
                );
              })}
            </svg>
          </div>
        )}
      </div>

      <p className="mt-3 text-xs leading-relaxed text-ink">{review.summary}</p>
    </div>
  );
}
