import {
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignHorizontalDistributeCenter,
  AlignLeft,
  AlignRight,
  AlignStartVertical,
  AlignVerticalDistributeCenter,
  Copy,
  Layers,
  Trash2
} from "lucide-react";
import { useBoardStore } from "../../store/useBoardStore.js";

export function MultiSelectBar() {
  const nodes = useBoardStore((s) => s.nodes);
  const canEdit = useBoardStore((s) => s.canEdit());
  const alignSelectedNodes = useBoardStore((s) => s.alignSelectedNodes);
  const wrapSelectedInZone = useBoardStore((s) => s.wrapSelectedInZone);
  const duplicateSelected = useBoardStore((s) => s.duplicateSelected);
  const deleteSelected = useBoardStore((s) => s.deleteSelected);

  const selectedArchNodes = nodes.filter((n) => n.selected && n.type !== "cloudZone");
  if (!canEdit || selectedArchNodes.length < 2) return null;

  return (
    <div className="atelier-panel no-scrollbar fixed left-1/2 top-16 z-30 flex max-w-[calc(100vw-16px)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-[2px] border-sea/60 px-2 py-1.5 shadow-xl sm:top-20 sm:px-2.5">
      <span className="shrink-0 whitespace-nowrap px-1.5 font-mono text-[10px] font-semibold text-sea">
        {selectedArchNodes.length} SELECTED
      </span>

      <span className="h-4 w-px bg-[var(--border-hairline)]" />

      <button
        type="button"
        onClick={() => alignSelectedNodes("left")}
        title="Align Left"
        className="rounded-[2px] p-1.5 text-ink hover:bg-[var(--bg-surface)] hover:text-sea"
      >
        <AlignLeft className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => alignSelectedNodes("centerX")}
        title="Align Center Horizontally"
        className="rounded-[2px] p-1.5 text-ink hover:bg-[var(--bg-surface)] hover:text-sea"
      >
        <AlignCenterHorizontal className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => alignSelectedNodes("right")}
        title="Align Right"
        className="rounded-[2px] p-1.5 text-ink hover:bg-[var(--bg-surface)] hover:text-sea"
      >
        <AlignRight className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => alignSelectedNodes("top")}
        title="Align Top"
        className="rounded-[2px] p-1.5 text-ink hover:bg-[var(--bg-surface)] hover:text-sea"
      >
        <AlignStartVertical className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => alignSelectedNodes("centerY")}
        title="Align Middle Vertically"
        className="rounded-[2px] p-1.5 text-ink hover:bg-[var(--bg-surface)] hover:text-sea"
      >
        <AlignCenterVertical className="h-3.5 w-3.5" />
      </button>

      {selectedArchNodes.length >= 3 && (
        <>
          <button
            type="button"
            onClick={() => alignSelectedNodes("distributeH")}
            title="Distribute Horizontally"
            className="rounded-[2px] p-1.5 text-ink hover:bg-[var(--bg-surface)] hover:text-sea"
          >
            <AlignHorizontalDistributeCenter className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => alignSelectedNodes("distributeV")}
            title="Distribute Vertically"
            className="rounded-[2px] p-1.5 text-ink hover:bg-[var(--bg-surface)] hover:text-sea"
          >
            <AlignVerticalDistributeCenter className="h-3.5 w-3.5" />
          </button>
        </>
      )}

      <span className="h-4 w-px bg-[var(--border-hairline)]" />

      <button
        type="button"
        onClick={() => wrapSelectedInZone("Private VPC Subnet")}
        title="Wrap selected components inside a Cloud VPC Zone"
        className="inline-flex items-center gap-1 rounded-[2px] border border-sea/60 bg-sea/10 px-2 py-1 font-mono text-[10px] font-semibold text-sea transition hover:bg-sea hover:text-white dark:hover:text-[#041319]"
      >
        <Layers className="h-3 w-3" />
        <span>WRAP VPC</span>
      </button>

      <button
        type="button"
        onClick={duplicateSelected}
        title="Duplicate Selected (Ctrl+D)"
        className="rounded-[2px] p-1.5 text-ink hover:bg-[var(--bg-surface)] hover:text-sea"
      >
        <Copy className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={deleteSelected}
        title="Delete Selected (Del)"
        className="rounded-[2px] p-1.5 text-muted hover:bg-vermilion/15 hover:text-vermilion"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
