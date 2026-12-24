import { memo, useState } from "react";
import { BaseEdge, EdgeLabelRenderer, getBezierPath } from "@xyflow/react";
import { useBoardStore } from "../../store/useBoardStore.js";

export const FlowEdge = memo(function FlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  label,
  selected
}) {
  const updateEdgeLabel = useBoardStore((s) => s.updateEdgeLabel);
  const canEdit = useBoardStore((s) => s.canEdit());
  const isHighlighted = useBoardStore((s) => s.highlightedEdgeIds.includes(id));
  const isSimulated = useBoardStore((s) => s.simulatedEdgeIds.includes(id));

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(label || "");

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition
  });

  const pulseStroke = isHighlighted
    ? "#C9412E"
    : isSimulated
      ? "#4DD2C6"
      : selected
        ? "#D99B4E"
        : "var(--accent-sea)";

  function commit() {
    setEditing(false);
    updateEdgeLabel(id, draft.trim());
  }

  return (
    <>
      {/* Subtle architectural base wire */}
      <BaseEdge
        id={`${id}_base`}
        path={edgePath}
        style={{
          stroke: isHighlighted ? "rgba(201,65,46,0.35)" : "var(--edge-wire)",
          strokeWidth: selected || isHighlighted ? 2.2 : 1.5
        }}
      />

      {/* Living animated data-flow pulse */}
      <path
        d={edgePath}
        fill="none"
        stroke={pulseStroke}
        strokeWidth={isHighlighted || isSimulated ? 3 : 1.9}
        className="animate-flow-edge pointer-events-none"
      />

      <EdgeLabelRenderer>
        <div
          style={{
            position: "absolute",
            transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
            pointerEvents: "all"
          }}
          className="nodrag nopan"
          onDoubleClick={(e) => {
            if (!canEdit) return;
            e.stopPropagation();
            setDraft(label || "");
            setEditing(true);
          }}
        >
          {editing ? (
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === "Enter") commit();
                if (e.key === "Escape") setEditing(false);
              }}
              placeholder="HTTPS / gRPC"
              className="w-24 rounded-[2px] border border-sea bg-[var(--bg-surface)] px-1.5 py-0.5 text-center font-mono text-[9px] text-ink outline-none"
            />
          ) : label ? (
            <span
              className={`inline-block cursor-pointer rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-medium tracking-[0.08em] ${
                isHighlighted
                  ? "border-vermilion bg-vermilion/20 text-vermilion"
                  : "border-[var(--border-strong)] bg-surface text-ink hover:border-sea hover:text-sea"
              }`}
            >
              {label}
            </span>
          ) : selected && canEdit ? (
            <button
              type="button"
              onClick={() => {
                setDraft("");
                setEditing(true);
              }}
              className="rounded-[2px] border border-dashed border-sea bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-sea"
            >
              + LABEL
            </button>
          ) : null}
        </div>
      </EdgeLabelRenderer>
    </>
  );
});
