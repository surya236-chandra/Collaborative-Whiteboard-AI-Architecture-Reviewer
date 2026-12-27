import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Gauge, X } from "lucide-react";
import { estimateArchitectureCapacity } from "@archboard/shared";
import { useBoardStore } from "../../store/useBoardStore.js";

const DAU_PRESETS = [
  { label: "1K", value: 1000 },
  { label: "25K", value: 25000 },
  { label: "250K", value: 250000 },
  { label: "1M", value: 1000000 },
  { label: "5M", value: 5000000 }
];

function formatCompact(num) {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(num >= 10_000 ? 0 : 1)}K`;
  return String(num);
}

export function CapacityEstimatorDrawer({ open, onClose }) {
  const nodes = useBoardStore((s) => s.nodes);
  const edges = useBoardStore((s) => s.edges);
  const [dau, setDau] = useState(25000);

  const report = useMemo(
    () => estimateArchitectureCapacity({ nodes, edges, dau }),
    [nodes, edges, dau]
  );

  if (!open) return null;

  return (
    <aside className="atelier-panel fixed bottom-16 right-2 top-16 z-40 flex w-[calc(100vw-16px)] max-w-[380px] flex-col rounded-[2px] sm:bottom-3 sm:right-3 sm:top-20 sm:z-30 sm:w-[380px]">
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.15em] text-sea">
          <Gauge className="h-4 w-4 text-vermilion" />
          <span>SCALE, LATENCY &amp; COST ESTIMATOR</span>
        </div>
        <button type="button" onClick={onClose} className="text-muted hover:text-ink">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {/* Interactive Traffic Target */}
        <div className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3">
          <div className="flex items-center justify-between font-mono text-[10px] font-semibold">
            <span className="tracking-wider text-muted">DAILY ACTIVE USERS (DAU)</span>
            <span className="text-sea">{formatCompact(dau)} DAU</span>
          </div>
          <div className="mt-2.5 grid grid-cols-5 gap-1">
            {DAU_PRESETS.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => setDau(p.value)}
                className={`rounded-[2px] border py-1 font-mono text-[10px] font-semibold transition ${
                  dau === p.value
                    ? "border-sea bg-sea/15 text-sea"
                    : "border-[var(--border-hairline)] text-muted hover:border-[var(--border-strong)] hover:text-ink"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Calculated Metrics Grid */}
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
            <div className="font-mono text-[9px] font-semibold tracking-wider text-muted">
              PEAK TRAFFIC
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-ink">
              {report.peakRps.toLocaleString()} <span className="text-[10px] text-muted">RPS</span>
            </div>
          </div>

          <div className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
            <div className="font-mono text-[9px] font-semibold tracking-wider text-muted">
              EST. CRITICAL PATH
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-sea">
              {report.p95LatencyMs}ms <span className="text-[10px] text-muted">p95</span>
            </div>
            <div className="font-mono text-[9px] text-muted">p50 ~ {report.p50LatencyMs}ms</div>
          </div>

          <div className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
            <div className="font-mono text-[9px] font-semibold tracking-wider text-muted">
              MANAGED AWS EST.
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-ink">
              ${report.totalManagedUsd.toLocaleString()}
              <span className="text-[10px] text-muted">/mo</span>
            </div>
          </div>

          <div className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-2.5">
            <div className="font-mono text-[9px] font-semibold tracking-wider text-muted">
              $0 FREE TIER FIT
            </div>
            <div
              className={`mt-1 font-mono text-xs font-bold ${
                report.fitsFreeTier ? "text-sea" : "text-amberwarm"
              }`}
            >
              {report.fitsFreeTier ? "YES ($0/mo)" : "SCALE TIER"}
            </div>
            <div className="font-mono text-[9px] text-muted">{report.breakdown.length} nodes</div>
          </div>
        </div>

        {/* Bottleneck Predictions */}
        <div>
          <div className="mb-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-muted">
            BOTTLENECK FORECAST
          </div>
          <div className="space-y-1.5">
            {report.bottlenecks.map((msg, idx) => (
              <div
                key={idx}
                className={`flex items-start gap-2 rounded-[2px] border-l-2 bg-[var(--bg-surface)] px-2.5 py-2 text-[11px] leading-snug text-ink ${
                  report.fitsFreeTier ? "border-sea" : "border-vermilion"
                }`}
              >
                {report.fitsFreeTier ? (
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sea" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-vermilion" />
                )}
                <span>{msg}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Component Breakdown */}
        <div>
          <div className="mb-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-muted">
            COMPONENT SIZING BREAKDOWN
          </div>
          {report.breakdown.length === 0 ? (
            <div className="rounded-[2px] border border-[var(--border-hairline)] p-3 text-center font-mono text-[10px] text-muted">
              Add nodes to calculate component sizing.
            </div>
          ) : (
            <div className="space-y-1.5">
              {report.breakdown.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-ink">{item.label}</div>
                    <div className="truncate font-mono text-[9px] text-muted">
                      +{item.latencyMs}ms hop · {item.freeTierLabel}
                    </div>
                  </div>
                  <div className="shrink-0 font-mono text-[11px] font-bold text-ink">
                    ${item.managedMonthlyUsd}/m
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
