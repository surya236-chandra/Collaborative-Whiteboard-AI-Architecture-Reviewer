import { memo, useMemo, useState } from "react";
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath } from "@xyflow/react";
import { useBoardStore } from "../../store/useBoardStore.js";

export const FlowEdge = memo(function FlowEdge({
  id,
  source,
  target,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  label,
  selected
}) {
  const edges = useBoardStore((s) => s.edges);
  const updateEdgeLabel = useBoardStore((s) => s.updateEdgeLabel);
  const canEdit = useBoardStore((s) => s.canEdit());
  const isHighlighted = useBoardStore((s) => s.highlightedEdgeIds.includes(id));
  const isSimulated = useBoardStore((s) => s.simulatedEdgeIds.includes(id));

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(label || "");

  // Detect parallel/bidirectional edges between the same pair and fan-out siblings from the same source
  const { laneOffset, labelShiftY } = useMemo(() => {
    const pairKey = (a, b) => (a < b ? `${a}::${b}` : `${b}::${a}`);
    const myPair = pairKey(source, target);
    const samePair = edges.filter((e) => pairKey(e.source, e.target) === myPair);
    const pairIdx = samePair.findIndex((e) => e.id === id);

    // Parallel / bidirectional edges get distinct orthogonal corridor offsets
    let offset = 28;
    let shiftY = 0;
    if (samePair.length > 1 && pairIdx >= 0) {
      const centered = pairIdx - (samePair.length - 1) / 2;
      offset = 28 + Math.abs(centered) * 26;
      shiftY = centered * 24;
    } else {
      // Stagger labels slightly when a node fans out to multiple targets cleanly
      const siblings = edges.filter((e) => e.source === source);
      if (siblings.length > 1) {
        const sIdx = siblings.findIndex((e) => e.id === id);
        if (sIdx >= 0) {
          shiftY = (sIdx - (siblings.length - 1) / 2) * 14;
        }
      }
    }
    return { laneOffset: offset, labelShiftY: shiftY };
  }, [edges, id, source, target]);

  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    borderRadius: 14,
    offset: laneOffset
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
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY + labelShiftY}px)`,
            pointerEvents: "all",
            zIndex: selected || editing ? 40 : 20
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
              className="w-28 rounded-[2px] border border-sea bg-[var(--bg-surface)] px-2 py-0.5 text-center font-mono text-[10px] text-ink shadow-md outline-none"
            />
          ) : label ? (
            <span
              title={label}
              className={`inline-block max-w-[148px] cursor-pointer truncate whitespace-nowrap rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-medium tracking-[0.06em] shadow-sm ${
                isHighlighted
                  ? "border-vermilion bg-vermilion/20 text-vermilion"
                  : selected
                    ? "border-sea bg-surface text-sea"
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
              className="whitespace-nowrap rounded-[2px] border border-dashed border-sea bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold text-sea shadow-sm"
            >
              + LABEL
            </button>
          ) : null}
        </div>
      </EdgeLabelRenderer>
    </>
  );
});
