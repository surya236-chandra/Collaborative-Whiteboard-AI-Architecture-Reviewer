import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Command,
  Download,
  History,
  LayoutGrid,
  Maximize2,
  Redo2,
  Undo2,
  Upload,
  ZoomIn,
  ZoomOut
} from "lucide-react";
import { useBoardStore } from "../../store/useBoardStore.js";

export function CanvasToolbar({
  zoom,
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
  onImportJson
}) {
  const canEdit = useBoardStore((s) => s.canEdit());
  const canUndo = useBoardStore((s) => s.past.length > 0);
  const canRedo = useBoardStore((s) => s.future.length > 0);
  const undo = useBoardStore((s) => s.undo);
  const redo = useBoardStore((s) => s.redo);
  const staticAnalysis = useBoardStore((s) => s.staticAnalysis);
  const setHighlights = useBoardStore((s) => s.setHighlights);

  const [linterOpen, setLinterOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [toast, setToast] = useState("");
  const fileRef = useRef(null);

  const findings = staticAnalysis?.findings || [];

  function flash(msg) {
    setToast(msg);
    window.setTimeout(() => setToast(""), 2200);
  }

  return (
    <div className="fixed bottom-4 left-1/2 z-30 -translate-x-1/2">
      {/* Feedback Toast */}
      {toast && (
        <div className="atelier-panel mb-2 text-center rounded-[2px] px-3 py-1 font-mono text-[10px] tracking-[0.14em] text-sea">
          {toast}
        </div>
      )}

      {/* Live Static Linter Popover */}
      {linterOpen && (
        <div className="atelier-panel mb-2.5 w-[340px] max-w-[92vw] rounded-[2px] p-3.5 sm:w-[400px]">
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
        <div className="atelier-panel mb-2.5 ml-auto w-56 rounded-[2px] p-1.5">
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

      {/* Main Bottom Floating Atelier Dock */}
      <div className="atelier-panel flex items-center gap-1 rounded-[2px] px-2 py-1.5">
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
          disabled={!canEdit}
          title="Auto-Arrange Layout (Dagre)"
          className="rounded-[2px] p-2 text-muted transition hover:bg-[var(--bg-surface)] hover:text-sea disabled:opacity-35"
        >
          <LayoutGrid className="h-3.5 w-3.5" />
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
        <span className="w-11 text-center font-mono text-[11px] font-semibold text-ink">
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
            setLinterOpen((v) => !v);
          }}
          className={`inline-flex items-center gap-1.5 rounded-[2px] border px-3 py-1 font-mono text-[11px] font-semibold tracking-wider transition ${
            findings.length > 0
              ? "border-vermilion/70 bg-vermilion/15 text-vermilion"
              : "border-sea/60 bg-sea/15 text-sea"
          }`}
        >
          {findings.length > 0 ? (
            <>
              <AlertTriangle className="h-3 w-3" />
              <span>{findings.length} {findings.length === 1 ? "WARNING" : "WARNINGS"}</span>
            </>
          ) : (
            <>
              <CheckCircle2 className="h-3 w-3" />
              <span>HEALTHY</span>
            </>
          )}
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
            setExportOpen((v) => !v);
          }}
          title="Export PNG / SVG / Mermaid / Markdown / JSON"
          className="rounded-[2px] p-2 text-muted transition hover:bg-[var(--bg-surface)] hover:text-sea"
        >
          <Download className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
