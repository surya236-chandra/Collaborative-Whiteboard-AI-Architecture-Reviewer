import { useEffect, useState } from "react";
import { ArrowLeftRight, Copy, Plus, SlidersHorizontal, Trash2, X } from "lucide-react";
import { NODE_META, NODE_TYPE_LIST } from "@archboard/shared";
import { useBoardStore } from "../../store/useBoardStore.js";
import { useAIStore } from "../../store/useAIStore.js";
import { NEXT_TIER_SUGGESTIONS } from "./CustomArchNode.jsx";

const TAG_PRESETS = [
  "HTTPS · SPA",
  "REST · 3x",
  "gRPC · GO",
  "POSTGRES · PRIMARY",
  "REDIS · TTL 300s",
  "KAFKA · ASYNC",
  "JWT · RATE LIMIT",
  "S3 · CDN"
];

const EDGE_PROTOCOL_PRESETS = [
  "HTTPS",
  "REST + JWT",
  "gRPC",
  "WebSocket",
  "SQL Query",
  "Cache Hit",
  "Async Event",
  "Webhook"
];

export function SelectionInspector({ hiddenByDrawer = false }) {
  const nodes = useBoardStore((s) => s.nodes);
  const edges = useBoardStore((s) => s.edges);
  const canEdit = useBoardStore((s) => s.canEdit());
  const updateNodeData = useBoardStore((s) => s.updateNodeData);
  const addConnectedNode = useBoardStore((s) => s.addConnectedNode);
  const duplicateNodeById = useBoardStore((s) => s.duplicateNodeById);
  const deleteNodeById = useBoardStore((s) => s.deleteNodeById);
  const updateEdgeLabel = useBoardStore((s) => s.updateEdgeLabel);
  const reverseEdge = useBoardStore((s) => s.reverseEdge);
  const deleteEdgeById = useBoardStore((s) => s.deleteEdgeById);
  const aiSidebarOpen = useAIStore((s) => s.sidebarOpen);

  const selectedNodes = nodes.filter((n) => n.selected);
  const selectedEdges = edges.filter((e) => e.selected);
  const activeNode = selectedNodes.length === 1 && selectedEdges.length === 0 ? selectedNodes[0] : null;
  const activeEdge = selectedEdges.length === 1 && selectedNodes.length === 0 ? selectedEdges[0] : null;

  const activeId = activeNode?.id || activeEdge?.id || null;
  const [dismissedId, setDismissedId] = useState(null);

  const [label, setLabel] = useState("");
  const [tag, setTag] = useState("");
  const [notes, setNotes] = useState("");
  const [edgeLabel, setEdgeLabel] = useState("");

  useEffect(() => {
    if (activeNode) {
      setLabel(activeNode.data?.label || "");
      setTag(activeNode.data?.tag || "");
      setNotes(activeNode.data?.notes || "");
    } else if (activeEdge) {
      setEdgeLabel(activeEdge.label || "");
    }
    if (activeId && activeId !== dismissedId) {
      setDismissedId(null);
    }
  }, [activeId, activeNode?.data?.label, activeNode?.data?.tag, activeNode?.data?.notes, activeEdge?.label]);

  if (!activeId || dismissedId === activeId || aiSidebarOpen || hiddenByDrawer) {
    return null;
  }

  if (activeNode) {
    const archType = activeNode.data?.archType || "server";
    const meta = NODE_META[archType] || NODE_META.server;
    const quickNext = NEXT_TIER_SUGGESTIONS[archType] || [];

    function commitNode() {
      if (!canEdit) return;
      updateNodeData(activeNode.id, {
        label: label.trim() || meta.label,
        tag: tag.trim(),
        notes: notes.trim()
      });
    }

    return (
      <aside className="atelier-panel fixed right-2 top-16 z-30 flex max-h-[calc(100dvh-136px)] w-[calc(100vw-16px)] max-w-[288px] flex-col rounded-[2px] sm:right-3 sm:top-20 sm:z-20 sm:max-h-[calc(100vh-220px)] sm:w-72">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-3.5 py-2.5">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.14em] text-sea">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>NODE INSPECTOR</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissedId(activeNode.id)}
            aria-label="Close inspector"
            className="text-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
          <div>
            <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              Component Name
            </label>
            <input
              value={label}
              disabled={!canEdit}
              onChange={(e) => setLabel(e.target.value)}
              onBlur={commitNode}
              onKeyDown={(e) => e.key === "Enter" && commitNode()}
              className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs font-semibold text-ink outline-none focus:border-sea disabled:opacity-60"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              Architecture Tier
            </label>
            <select
              value={archType}
              disabled={!canEdit}
              onChange={(e) => {
                const nextType = e.target.value;
                const nextMeta = NODE_META[nextType];
                updateNodeData(activeNode.id, {
                  archType: nextType,
                  tag: tag || nextMeta?.defaultTag || ""
                });
              }}
              className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[11px] text-ink outline-none focus:border-sea disabled:opacity-60"
            >
              {NODE_TYPE_LIST.map((t) => (
                <option key={t} value={t}>
                  {NODE_META[t].label} ({NODE_META[t].tier})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              Protocol / Tech Tag
            </label>
            <input
              value={tag}
              disabled={!canEdit}
              onChange={(e) => setTag(e.target.value)}
              onBlur={commitNode}
              onKeyDown={(e) => e.key === "Enter" && commitNode()}
              placeholder={meta.defaultTag}
              className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[11px] text-ink outline-none focus:border-sea disabled:opacity-60"
            />
            {canEdit && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {TAG_PRESETS.slice(0, 6).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setTag(preset);
                      updateNodeData(activeNode.id, { tag: preset });
                    }}
                    className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[9px] text-muted transition hover:border-sea hover:text-sea"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
              Specs &amp; Scaling Notes
            </label>
            <textarea
              rows={3}
              value={notes}
              disabled={!canEdit}
              onChange={(e) => setNotes(e.target.value)}
              onBlur={commitNode}
              placeholder="e.g., Auto-scales 2-8 pods, 99.95% SLA, JWT verified..."
              className="mt-1 w-full resize-none rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-ink outline-none focus:border-sea disabled:opacity-60"
            />
          </div>

          {canEdit && quickNext.length > 0 && (
            <div className="border-t border-[var(--border-hairline)] pt-2.5">
              <div className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
                Quick-Connect Next Tier
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickNext.map((item) => (
                  <button
                    key={item.archType}
                    type="button"
                    onClick={() => addConnectedNode(activeNode.id, item.archType, item.edgeLabel)}
                    className="inline-flex items-center gap-1 rounded-[2px] border border-sea/50 bg-sea/10 px-2 py-1 font-mono text-[10px] font-semibold text-sea transition hover:bg-sea hover:text-white dark:hover:text-[#041319]"
                  >
                    <Plus className="h-3 w-3" />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {canEdit && (
          <div className="flex items-center gap-2 border-t border-[var(--border-hairline)] p-2.5">
            <button
              type="button"
              onClick={() => duplicateNodeById(activeNode.id)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] py-1.5 font-mono text-[10px] font-semibold text-ink transition hover:border-sea hover:text-sea"
            >
              <Copy className="h-3 w-3" />
              <span>DUPLICATE</span>
            </button>
            <button
              type="button"
              onClick={() => deleteNodeById(activeNode.id)}
              className="flex items-center justify-center gap-1 rounded-[2px] border border-vermilion/50 bg-vermilion/10 px-3 py-1.5 font-mono text-[10px] font-semibold text-vermilion transition hover:bg-vermilion hover:text-white"
            >
              <Trash2 className="h-3 w-3" />
              <span>DELETE</span>
            </button>
          </div>
        )}
      </aside>
    );
  }

  // Edge Inspector
  const srcNode = nodes.find((n) => n.id === activeEdge.source);
  const tgtNode = nodes.find((n) => n.id === activeEdge.target);

  return (
    <aside className="atelier-panel fixed right-2 top-16 z-30 flex w-[calc(100vw-16px)] max-w-[288px] flex-col rounded-[2px] sm:right-3 sm:top-20 sm:z-20 sm:w-72">
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-3.5 py-2.5">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.14em] text-sea">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>CONNECTION INSPECTOR</span>
        </div>
        <button
          type="button"
          onClick={() => setDismissedId(activeEdge.id)}
          aria-label="Close inspector"
          className="text-muted hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="space-y-3 p-3.5">
        <div className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2.5 py-2 font-mono text-[10px] text-ink">
          <span className="font-semibold text-sea">{srcNode?.data?.label || activeEdge.source}</span>
          <span className="mx-1.5 text-muted">→</span>
          <span className="font-semibold text-ink">{tgtNode?.data?.label || activeEdge.target}</span>
        </div>

        <div>
          <label className="block font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
            Protocol / Flow Label
          </label>
          <input
            value={edgeLabel}
            disabled={!canEdit}
            onChange={(e) => setEdgeLabel(e.target.value)}
            onBlur={() => canEdit && updateEdgeLabel(activeEdge.id, edgeLabel.trim())}
            onKeyDown={(e) =>
              e.key === "Enter" && canEdit && updateEdgeLabel(activeEdge.id, edgeLabel.trim())
            }
            placeholder="e.g., HTTPS + JWT"
            className="mt-1 w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 font-mono text-[11px] text-ink outline-none focus:border-sea disabled:opacity-60"
          />
          {canEdit && (
            <div className="mt-2 flex flex-wrap gap-1">
              {EDGE_PROTOCOL_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    setEdgeLabel(preset);
                    updateEdgeLabel(activeEdge.id, preset);
                  }}
                  className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[9px] text-muted transition hover:border-sea hover:text-sea"
                >
                  {preset}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {canEdit && (
        <div className="flex items-center gap-2 border-t border-[var(--border-hairline)] p-2.5">
          <button
            type="button"
            onClick={() => reverseEdge(activeEdge.id)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] py-1.5 font-mono text-[10px] font-semibold text-ink transition hover:border-sea hover:text-sea"
          >
            <ArrowLeftRight className="h-3 w-3" />
            <span>REVERSE</span>
          </button>
          <button
            type="button"
            onClick={() => deleteEdgeById(activeEdge.id)}
            className="flex items-center justify-center gap-1 rounded-[2px] border border-vermilion/50 bg-vermilion/10 px-3 py-1.5 font-mono text-[10px] font-semibold text-vermilion transition hover:bg-vermilion hover:text-white"
          >
            <Trash2 className="h-3 w-3" />
            <span>DELETE</span>
          </button>
        </div>
      )}
    </aside>
  );
}
