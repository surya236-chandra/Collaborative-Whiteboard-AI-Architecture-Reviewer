import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Command,
  Download,
  Gauge,
  HelpCircle,
  History,
  LayoutGrid,
  Magnet,
  Maximize2,
  Play,
  Redo2,
  Square,
  Trash2,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import { useBoardStore } from "../../store/useBoardStore.js";

const SHORTCUTS = [
  { keys: "Click Node", desc: "Open quick + Connect Next bar & Inspector" },
  { keys: "Double-Click", desc: "Inline edit node label, tag, or wire" },
  { keys: "Ctrl + K", desc: "Spotlight search & quick commands" },
  { keys: "Ctrl + D", desc: "Duplicate selected component(s)" },
  { keys: "Ctrl + A", desc: "Select all components" },
  { keys: "Ctrl + Z / Y", desc: "40-step Undo & Redo" },
  { keys: "Del / Backspace", desc: "Delete selected node or wire" },
  { keys: "Ctrl + S", desc: "Save board revision immediately" }
];

export function CanvasToolbar({
  zoom,
  snapEnabled = true,
  onToggleSnap,
  isSimulating = false,
  onToggleSimulate,
  capacityOpen = false,
  onToggleCapacity,
  onClearCanvas,
  onZoomIn,
  onZoomOut,
  onFitView,
  onAutoLayout,
  onOpenCommand,
  onOpenSnapshots,
  onFocusFinding,
  onExportPng,
  onExportSvg,
  onCopyMermaid,
  onExportJson,
  onExportMarkdown,
  onExportDockerCompose,
  onExportTerraform,
  onImportJson
}) {
  const canEdit = useBoardStore((s) => s.canEdit());
  const hasNodes = useBoardStore((s) => s.nodes.length > 0);
  const canUndo = useBoardStore((s) => s.past.length > 0);
  const canRedo = useBoardStore((s) => s.future.length > 0);
  const undo = useBoardStore((s) => s.undo);
  const redo = useBoardStore((s) => s.redo);
  const staticAnalysis = useBoardStore((s) => s.staticAnalysis);
  const setHighlights = useBoardStore((s) => s.setHighlights);

  const [linterOpen, setLinterOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [toast, setToast] = useState("");
  const fileRef = useRef(null);

  const findings = staticAnalysis?.findings || [];

  function flash(msg) {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2200);
  }

  return (
    <div className="fixed bottom-2 left-1/2 z-30 flex max-w-[calc(100vw-16px)] -translate-x-1/2 flex-col items-center sm:bottom-4">
      {/* Feedback Toast */}
      {toast && (
        <div className="atelier-panel mb-2 text-center rounded-[2px] px-3 py-1 font-mono text-[10px] tracking-[0.14em] text-sea">
          {toast}
        </div>
      )}

      {/* Live Static Linter Popover */}
      {linterOpen && (
        <div className="atelier-panel mb-2.5 w-[calc(100vw-24px)] max-w-[400px] rounded-[2px] p-3.5">
          <div className="mb-2.5 flex items-center justify-between border-b border-[var(--border-hairline)] pb-2">
            <div>
              <div className="font-mono text-[11px] font-semibold tracking-[0.16em] text-sea">
                DETERMINISTIC STATIC LINTER
              </div>
              <div className="font-mono text-[10px] font-medium text-muted">
                BASELINE SCORE: {staticAnalysis?.deterministicScore ?? 100}/100 · ZERO AI QUOTA
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setHighlights([], []);
                setLinterOpen(false);
              }}
              className="font-mono text-[10px] font-semibold text-muted hover:text-ink"
            >
              CLEAR
            </button>
          </div>

          {findings.length === 0 ? (
            <div className="py-4 text-center font-mono text-xs text-sea">
              ✓ No structural anti-patterns detected.
            </div>
          ) : (
            <div className="max-h-60 space-y-2 overflow-y-auto">
              {findings.map((f, idx) => (
                <button
                  key={`${f.ruleId}-${idx}`}
                  type="button"
                  onClick={() => onFocusFinding(f)}
                  className="w-full rounded-[2px] border-l-2 border-vermilion bg-[var(--bg-surface)] px-3 py-2 text-left transition hover:bg-[var(--bg-elevated)]"
                >
                  <div className="flex items-center justify-between font-mono text-[10px] font-semibold tracking-wider">
                    <span className="uppercase text-vermilion">
                      {f.severity} · {f.ruleId}
                    </span>
                    <span className="text-sea">LOCATE →</span>
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-ink">{f.title}</div>
                  <p className="mt-0.5 text-[11px] leading-snug text-muted">{f.description}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Multi-Format Export Popover */}
      {exportOpen && (
        <div className="atelier-panel mb-2.5 w-60 max-w-[calc(100vw-24px)] rounded-[2px] p-1.5 sm:ml-auto sm:w-56">
          {[
            {
              label: "Export PNG (2x High-Res)",
              action: async () => {
                await onExportPng();
                flash("PNG EXPORTED");
              }
            },
            {
              label: "Export Vector SVG",
              action: async () => {
                await onExportSvg();
                flash("SVG EXPORTED");
              }
            },
            {
              label: "Copy Mermaid.js Syntax",
              action: async () => {
                await onCopyMermaid();
                flash("MERMAID COPIED TO CLIPBOARD");
              }
            },
            {
              label: "Download Markdown RFC (.md)",
              action: () => {
                onExportMarkdown();
                flash("MARKDOWN RFC DOWNLOADED");
              }
            },
            {
              label: "Download Architecture JSON",
              action: () => {
                onExportJson();
                flash("JSON EXPORTED");
              }
            },
            {
              label: "Export docker-compose.yml (IaC)",
              action: () => {
                onExportDockerCompose?.();
                flash("DOCKER-COMPOSE.YML DOWNLOADED");
              }
            },
            {
              label: "Export Terraform HCL (main.tf)",
              action: () => {
                onExportTerraform?.();
                flash("TERRAFORM MAIN.TF DOWNLOADED");
              }
            }
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={async () => {
                setExportOpen(false);
                await item.action();
              }}
              className="block w-full rounded-[2px] px-3 py-2 text-left font-mono text-[10px] tracking-wider text-ink transition hover:bg-[var(--bg-surface)] hover:text-sea"
            >
              {item.label}
            </button>
          ))}
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                setExportOpen(false);
                fileRef.current?.click();
              }}
              className="mt-1 flex w-full items-center gap-2 border-t border-[var(--border-hairline)] px-3 py-2 text-left font-mono text-[10px] tracking-wider text-muted hover:text-ink"
            >
              <Upload className="h-3 w-3" />
              <span>Import JSON File</span>
            </button>
          )}
        </div>
      )}

      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportJson(file);
          e.target.value = "";
        }}
      />

      {/* Keyboard Shortcuts & Quick Tips Popover */}
      {helpOpen && (
        <div className="atelier-panel mb-2.5 w-[calc(100vw-24px)] max-w-80 rounded-[2px] p-3.5 sm:ml-auto">
          <div className="mb-2 flex items-center justify-between border-b border-[var(--border-hairline)] pb-1.5">
            <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-sea">
              QUICK TIPS &amp; SHORTCUTS
            </span>
            <button
              type="button"
              onClick={() => setHelpOpen(false)}
              className="font-mono text-[10px] font-semibold text-muted hover:text-ink"
            >
              CLOSE
            </button>
          </div>
          <div className="space-y-1.5">
            {SHORTCUTS.map((s) => (
              <div key={s.keys} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-muted">{s.desc}</span>
                <kbd className="shrink-0 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-ink">
                  {s.keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Bottom Floating Atelier Dock */}
      <div className="atelier-panel no-scrollbar flex max-w-full items-center gap-0.5 overflow-x-auto rounded-[2px] px-1.5 py-1.5 sm:gap-1 sm:px-2">
        <button
          type="button"
          onClick={undo}
          disabled={!canEdit || !canUndo}
          title="Undo (Ctrl+Z)"
          className="rounded-[2px] p-2 text-muted transition hover:bg-[var(--bg-surface)] hover:text-ink disabled:opacity-35"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={!canEdit || !canRedo}
          title="Redo (Ctrl+Y)"
          className="rounded-[2px] p-2 text-muted transition hover:bg-[var(--bg-surface)] hover:text-ink disabled:opacity-35"
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-[var(--border-hairline)]" />

        <button
          type="button"
          onClick={() => onAutoLayout("LR")}
          disabled={!canEdit || !hasNodes}
          title="Auto-Arrange Layout (Dagre)"
          className="rounded-[2px] p-2 text-muted transition hover:bg-[var(--bg-surface)] hover:text-sea disabled:opacity-35"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onToggleSimulate}
          disabled={!hasNodes}
          title={isSimulating ? "Stop Request-Flow Simulation" : "Simulate Live Request Traffic Flow"}
          className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-1 font-mono text-[10px] font-semibold tracking-wider transition disabled:opacity-35 ${
            isSimulating
              ? "border-vermilion bg-vermilion/15 text-vermilion"
              : "border-transparent text-muted hover:border-sea/50 hover:bg-sea/10 hover:text-sea"
          }`}
        >
          {isSimulating ? <Square className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          <span className="hidden md:inline">{isSimulating ? "STOP" : "SIMULATE"}</span>
        </button>

        <button
          type="button"
          onClick={onToggleSnap}
          title={snapEnabled ? "Snap-to-Grid: ON (click to toggle)" : "Snap-to-Grid: OFF"}
          className={`rounded-[2px] p-2 transition ${
            snapEnabled
              ? "text-sea hover:bg-[var(--bg-surface)]"
              : "text-muted hover:bg-[var(--bg-surface)] hover:text-ink"
          }`}
        >
          <Magnet className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenCommand}
          title="Command Palette (Ctrl+K)"
          className="rounded-[2px] p-2 text-muted transition hover:bg-[var(--bg-surface)] hover:text-ink"
        >
          <Command className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-[var(--border-hairline)]" />

        <button
          type="button"
          onClick={onZoomOut}
          title="Zoom Out"
          className="rounded-[2px] p-1.5 text-muted hover:text-ink"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <span className="hidden w-11 text-center font-mono text-[11px] font-semibold text-ink sm:inline-block">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={onZoomIn}
          title="Zoom In"
          className="rounded-[2px] p-1.5 text-muted hover:text-ink"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onFitView}
          title="Fit Canvas"
          className="rounded-[2px] p-1.5 text-muted hover:text-ink"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>

        <span className="mx-1 h-4 w-px bg-[var(--border-hairline)]" />

        {/* Live Static Linter Health Pill */}
        <button
          type="button"
          onClick={() => {
            setExportOpen(false);
            setHelpOpen(false);
            setLinterOpen((v) => !v);
          }}
          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[2px] border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider transition sm:px-3 sm:text-[11px] ${
            findings.length > 0
              ? "border-vermilion/70 bg-vermilion/15 text-vermilion"
              : "border-sea/60 bg-sea/15 text-sea"
          }`}
        >
          {findings.length > 0 ? (
            <>
              <AlertTriangle className="h-3 w-3 shrink-0" />
              <span>
                {findings.length} <span className="hidden sm:inline">{findings.length === 1 ? "WARNING" : "WARNINGS"}</span>
              </span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3 w-3 shrink-0" />
              <span className="hidden sm:inline">HEALTHY</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleCapacity}
          title="Scale, Latency & Cloud Cost Estimator"
          className={`rounded-[2px] p-2 transition ${
            capacityOpen
              ? "bg-sea/15 text-sea"
              : "text-muted hover:bg-[var(--bg-surface)] hover:text-sea"
          }`}
        >
          <Gauge className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={onOpenSnapshots}
          title="Version Snapshots"
          className="rounded-[2px] p-2 text-muted transition hover:bg-[var(--bg-surface)] hover:text-ink"
        >
          <History className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            setLinterOpen(false);
            setHelpOpen(false);
            setExportOpen((v) => !v);
          }}
          title="Export PNG / SVG / Mermaid / Markdown / JSON"
          className="rounded-[2px] p-2 text-muted transition hover:bg-[var(--bg-surface)] hover:text-sea"
        >
          <Download className="h-3.5 w-3.5" />
        </button>

        {canEdit && hasNodes && (
          <button
            type="button"
            onClick={() => {
              if (!confirmClear) {
                setConfirmClear(true);
                window.setTimeout(() => setConfirmClear(false), 3000);
                return;
              }
              setConfirmClear(false);
              onClearCanvas?.();
              flash("CANVAS CLEARED (CTRL+Z TO UNDO)");
            }}
            title={confirmClear ? "Click again to confirm Clear Canvas" : "Clear Canvas (Undoable)"}
            className={`rounded-[2px] px-2 py-1.5 font-mono text-[10px] font-semibold transition ${
              confirmClear
                ? "bg-vermilion text-white"
                : "text-muted hover:bg-vermilion/15 hover:text-vermilion"
            }`}
          >
            {confirmClear ? "CLEAR?" : <Trash2 className="h-3.5 w-3.5" />}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setLinterOpen(false);
            setExportOpen(false);
            setHelpOpen((v) => !v);
          }}
          title="Shortcuts & Quick Tips"
          className={`rounded-[2px] p-2 transition ${
            helpOpen ? "text-sea" : "text-muted hover:bg-[var(--bg-surface)] hover:text-ink"
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
