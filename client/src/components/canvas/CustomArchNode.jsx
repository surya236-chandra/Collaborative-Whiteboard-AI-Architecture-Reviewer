import { memo, useState } from "react";
import { Handle, Position } from "@xyflow/react";
import {
  AlertTriangle,
  Cpu,
  Database,
  Globe,
  HardDrive,
  Layers,
  MessageSquare,
  Network,
  Server,
  Shield,
  Sparkles,
  StickyNote
} from "lucide-react";
import { NODE_META } from "@archboard/shared";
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

export const CustomArchNode = memo(function CustomArchNode({ id, data, selected }) {
  const updateNodeData = useBoardStore((s) => s.updateNodeData);
  const canEdit = useBoardStore((s) => s.canEdit());
  const isHighlighted = useBoardStore((s) => s.highlightedNodeIds.includes(id));
  const peerSel = useCollabStore((s) => s.peerSelections[id]);

  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(data.label || "");
  const [tag, setTag] = useState(data.tag || "");
  const [notes, setNotes] = useState(data.notes || "");

  const archType = data.archType || "server";
  const meta = NODE_META[archType] || NODE_META.server;
  const Icon = ICON_MAP[archType] || Server;
  const isNote = archType === "note";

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
        setLabel(data.label || "");
        setTag(data.tag || "");
        setNotes(data.notes || "");
        setEditing(true);
      }}
      className={`group relative min-w-[186px] max-w-[240px] rounded-[2px] border transition-shadow duration-150 ${
        isHighlighted
          ? "animate-radar-alert border-vermilion bg-[var(--bg-node)]"
          : selected
            ? "border-sea bg-[var(--bg-node)] shadow-[0_0_0_1px_var(--accent-sea),0_12px_30px_rgba(0,0,0,0.28)]"
            : "border-[var(--border-strong)] bg-[var(--bg-node)] shadow-[0_8px_24px_rgba(0,0,0,0.18)] hover:border-sea/70"
      }`}
    >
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

      {/* Connection Handles (Hidden on pure Note nodes unless hovered) */}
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
