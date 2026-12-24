import { memo, useState } from "react";
import { Handle, NodeToolbar, Position } from "@xyflow/react";
import {
  AlertTriangle,
  Copy,
  Cpu,
  Database,
  Globe,
  HardDrive,
  Layers,
  MessageSquare,
  Network,
  Pencil,
  Plus,
  Server,
  Shield,
  Sparkles,
  StickyNote,
  Trash2,
  Zap
} from "lucide-react";
import { NODE_META, NODE_TYPES } from "@archboard/shared";
import { useBoardStore } from "../../store/useBoardStore.js";
import { useCollabStore } from "../../store/useCollabStore.js";

const ICON_MAP = {
  client: Globe,
  load_balancer: Network,
  api_gateway: Shield,
  server: Server,
  database: Database,
  cache: Cpu,
  queue: MessageSquare,
  external_api: Sparkles,
  storage: HardDrive,
  note: StickyNote,
  zone: Layers
};

export const NEXT_TIER_SUGGESTIONS = {
  [NODE_TYPES.CLIENT]: [
    { archType: NODE_TYPES.LOAD_BALANCER, label: "LB", edgeLabel: "HTTPS" },
    { archType: NODE_TYPES.API_GATEWAY, label: "Gateway", edgeLabel: "HTTPS + JWT" },
    { archType: NODE_TYPES.SERVER, label: "Server", edgeLabel: "REST" }
  ],
  [NODE_TYPES.LOAD_BALANCER]: [
    { archType: NODE_TYPES.API_GATEWAY, label: "Gateway", edgeLabel: "Route" },
    { archType: NODE_TYPES.SERVER, label: "Server", edgeLabel: "Round Robin" }
  ],
  [NODE_TYPES.API_GATEWAY]: [
    { archType: NODE_TYPES.SERVER, label: "Server", edgeLabel: "Authorized" },
    { archType: NODE_TYPES.CACHE, label: "Cache", edgeLabel: "Rate Limit" },
    { archType: NODE_TYPES.EXTERNAL_API, label: "AI / API", edgeLabel: "Proxy" }
  ],
  [NODE_TYPES.SERVER]: [
    { archType: NODE_TYPES.DATABASE, label: "DB", edgeLabel: "Query" },
    { archType: NODE_TYPES.CACHE, label: "Cache", edgeLabel: "Read-Through" },
    { archType: NODE_TYPES.QUEUE, label: "Queue", edgeLabel: "Publish" },
    { archType: NODE_TYPES.EXTERNAL_API, label: "AI", edgeLabel: "API Call" }
  ],
  [NODE_TYPES.QUEUE]: [
    { archType: NODE_TYPES.SERVER, label: "Worker", edgeLabel: "Consume" },
    { archType: NODE_TYPES.DATABASE, label: "DB", edgeLabel: "Persist" }
  ],
  [NODE_TYPES.DATABASE]: [
    { archType: NODE_TYPES.CACHE, label: "Cache", edgeLabel: "Sync" },
    { archType: NODE_TYPES.STORAGE, label: "Backup", edgeLabel: "Snapshot" }
  ],
  [NODE_TYPES.CACHE]: [{ archType: NODE_TYPES.DATABASE, label: "DB", edgeLabel: "Miss Fallback" }],
  [NODE_TYPES.STORAGE]: [{ archType: NODE_TYPES.SERVER, label: "Server", edgeLabel: "Signed URL" }],
  [NODE_TYPES.EXTERNAL_API]: [{ archType: NODE_TYPES.SERVER, label: "Webhook", edgeLabel: "Callback" }]
};

export const CustomArchNode = memo(function CustomArchNode({ id, data, selected }) {
  const updateNodeData = useBoardStore((s) => s.updateNodeData);
  const addConnectedNode = useBoardStore((s) => s.addConnectedNode);
  const duplicateNodeById = useBoardStore((s) => s.duplicateNodeById);
  const deleteNodeById = useBoardStore((s) => s.deleteNodeById);
  const runChaosOnNode = useBoardStore((s) => s.runChaosOnNode);
  const canEdit = useBoardStore((s) => s.canEdit());
  const isHighlighted = useBoardStore((s) => s.highlightedNodeIds.includes(id));
  const isSimulated = useBoardStore((s) => s.simulatedNodeIds.includes(id));
  const peerSel = useCollabStore((s) => s.peerSelections[id]);

  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(data.label || "");
  const [tag, setTag] = useState(data.tag || "");
  const [notes, setNotes] = useState(data.notes || "");

  const archType = data.archType || "server";
  const meta = NODE_META[archType] || NODE_META.server;
  const Icon = ICON_MAP[archType] || Server;
  const isNote = archType === "note";
  const quickNext = NEXT_TIER_SUGGESTIONS[archType] || [];

  function openInlineEdit() {
    setLabel(data.label || "");
    setTag(data.tag || "");
    setNotes(data.notes || "");
    setEditing(true);
  }

  function commitEdit() {
    setEditing(false);
    updateNodeData(id, {
      label: label.trim() || meta.label,
      tag: tag.trim(),
      notes: notes.trim()
    });
  }

  return (
    <div
      onDoubleClick={(e) => {
        if (!canEdit) return;
        e.stopPropagation();
        openInlineEdit();
      }}
      className={`group relative min-w-[186px] max-w-[240px] rounded-[2px] border transition-all duration-200 ${
        isHighlighted
          ? "animate-radar-alert border-vermilion bg-[var(--bg-node)]"
          : isSimulated
            ? "border-sea bg-[var(--bg-node)] shadow-[0_0_0_2px_var(--accent-sea),0_0_28px_rgba(77,210,198,0.45)]"
            : selected
              ? "border-sea bg-[var(--bg-node)] shadow-[0_0_0_1px_var(--accent-sea),0_12px_30px_rgba(0,0,0,0.28)]"
              : "border-[var(--border-strong)] bg-[var(--bg-node)] shadow-[0_8px_24px_rgba(0,0,0,0.18)] hover:border-sea/70"
      }`}
    >
      {/* Floating Quick-Action Context Pill (One-Click Next-Tier Wiring, Edit, Duplicate, Delete) */}
      {canEdit && !editing && (
        <NodeToolbar isVisible={selected} position={Position.Top} offset={10}>
          <div className="atelier-panel flex items-center gap-1 rounded-[2px] px-1.5 py-1 shadow-lg">
            {quickNext.length > 0 && (
              <>
                <span className="hidden px-1 font-mono text-[9px] font-semibold tracking-wider text-muted sm:inline">
                  CONNECT:
                </span>
                {quickNext.map((item) => (
                  <button
                    key={item.archType}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      addConnectedNode(id, item.archType, item.edgeLabel);
                    }}
                    title={`Add & connect ${NODE_META[item.archType]?.label || item.label} (${item.edgeLabel})`}
                    className="inline-flex items-center gap-0.5 rounded-[2px] border border-sea/40 bg-sea/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sea transition hover:bg-sea hover:text-white dark:hover:text-[#041319]"
                  >
                    <Plus className="h-2.5 w-2.5" />
                    <span>{item.label}</span>
                  </button>
                ))}
                <span className="mx-0.5 h-3.5 w-px bg-[var(--border-hairline)]" />
              </>
            )}

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openInlineEdit();
              }}
              title="Edit label & notes (Double-click)"
              className="rounded-[2px] p-1 text-ink transition hover:bg-[var(--bg-surface)] hover:text-sea"
            >
              <Pencil className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                duplicateNodeById(id);
              }}
              title="Duplicate node (Ctrl+D)"
              className="rounded-[2px] p-1 text-ink transition hover:bg-[var(--bg-surface)] hover:text-sea"
            >
              <Copy className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                runChaosOnNode(id);
              }}
              title="Chaos Test: Simulate killing this component to see blast radius"
              className="rounded-[2px] p-1 text-vermilion transition hover:bg-vermilion/15"
            >
              <Zap className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                deleteNodeById(id);
              }}
              title="Delete node (Del)"
              className="rounded-[2px] p-1 text-muted transition hover:bg-vermilion/15 hover:text-vermilion"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </NodeToolbar>
      )}

      {/* Left Semantic Tier Accent Stripe */}
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-[3px]"
        style={{ backgroundColor: isHighlighted ? "#C9412E" : meta.accent }}
      />

      {peerSel && !selected && (
        <span
          className="pointer-events-none absolute -top-5 left-0 whitespace-nowrap rounded-[2px] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#041319]"
          style={{ backgroundColor: peerSel.color || "#4DD2C6" }}
        >
          {peerSel.name}
        </span>
      )}

      {isHighlighted && (
        <span
          title="Flagged by Architecture Linter / AI Review"
          className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-[2px] bg-vermilion text-[#f2efe9] shadow"
        >
          <AlertTriangle className="h-3 w-3" />
        </span>
      )}

      {/* Connection Handles (Hidden on pure Note nodes) */}
      {!isNote && (
        <>
          <Handle type="target" position={Position.Left} id="l" />
          <Handle type="source" position={Position.Right} id="r" />
          <Handle type="target" position={Position.Top} id="t" />
          <Handle type="source" position={Position.Bottom} id="b" />
        </>
      )}

      {editing ? (
        <div className="space-y-2 p-3 pl-4" onClick={(e) => e.stopPropagation()}>
          <input
            autoFocus
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitEdit();
              if (e.key === "Escape") setEditing(false);
            }}
            placeholder="Component name"
            className="w-full rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1 text-xs font-semibold text-ink outline-none focus:border-sea"
          />
          <input
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitEdit();
            }}
            placeholder="Protocol / tag (e.g. REST · 3x)"
            className="w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 font-mono text-[10px] text-ink outline-none focus:border-sea"
          />
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Architecture notes..."
            className="w-full resize-none rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] text-muted outline-none focus:border-sea"
          />
          <div className="flex justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="px-2 py-0.5 font-mono text-[9px] text-muted hover:text-ink"
            >
              CANCEL
            </button>
            <button
              type="button"
              onClick={commitEdit}
              className="rounded-[2px] bg-sea px-2.5 py-1 font-mono text-[10px] font-semibold text-white dark:text-[#041319]"
            >
              SAVE
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-2.5 p-3 pl-4">
          <div
            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[2px] border border-[var(--border-hairline)]"
            style={{ backgroundColor: `${meta.accent}1a`, color: meta.accent }}
          >
            <Icon className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-ink">
              {data.label || meta.label}
            </div>
            <div className="mt-0.5 truncate font-mono text-[10px] font-medium tracking-[0.1em] text-muted">
              {data.tag || meta.defaultTag}
            </div>
            {data.notes && (
              <p className="mt-1.5 line-clamp-2 border-t border-[var(--border-hairline)] pt-1 text-[11px] leading-snug text-muted">
                {data.notes}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
});
