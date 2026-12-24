import { memo, useState } from "react";
import { NodeResizer } from "@xyflow/react";
import { useBoardStore } from "../../store/useBoardStore.js";

export const CloudZoneNode = memo(function CloudZoneNode({ id, data, selected }) {
  const updateNodeData = useBoardStore((s) => s.updateNodeData);
  const canEdit = useBoardStore((s) => s.canEdit());
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(data.label || "Cloud VPC Zone");

  function commit() {
    setEditing(false);
    updateNodeData(id, { label: label.trim() || "Cloud VPC Zone" });
  }

  return (
    <div
      onDoubleClick={(e) => {
        if (!canEdit) return;
        e.stopPropagation();
        setLabel(data.label || "Cloud VPC Zone");
        setEditing(true);
      }}
      className={`h-full w-full rounded-[2px] border border-dashed transition-colors ${
        selected
          ? "border-sea bg-sea/[0.06]"
          : "border-[var(--border-strong)] bg-[var(--bg-surface)]/30"
      }`}
    >
      <NodeResizer
        isVisible={selected && canEdit}
        minWidth={240}
        minHeight={180}
        lineClassName="!border-sea"
        handleClassName="!h-2.5 !w-2.5 !rounded-none !border !border-sea !bg-[var(--bg-canvas)]"
      />

      <div className="flex items-center justify-between border-b border-dashed border-[var(--border-hairline)] px-3 py-1.5">
        {editing ? (
          <input
            autoFocus
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
              if (e.key === "Escape") setEditing(false);
            }}
            className="w-48 bg-transparent font-mono text-[10px] tracking-[0.18em] text-ink outline-none"
          />
        ) : (
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-sea">
            {data.label || "Cloud VPC Zone"}
          </span>
        )}
        <span className="font-mono text-[10px] font-medium tracking-[0.14em] text-muted">
          {data.tag || "SUBNET · VPC"}
        </span>
      </div>
    </div>
  );
});
