import { Copy, Layers, LayoutGrid, Maximize2, Plus, Trash2, Zap } from "lucide-react";
import { NODE_META, NODE_TYPES } from "@archboard/shared";

const QUICK_ADD_TYPES = [
  NODE_TYPES.CLIENT,
  NODE_TYPES.LOAD_BALANCER,
  NODE_TYPES.API_GATEWAY,
  NODE_TYPES.SERVER,
  NODE_TYPES.DATABASE,
  NODE_TYPES.CACHE,
  NODE_TYPES.QUEUE,
  NODE_TYPES.ZONE
];

export function CanvasContextMenu({
  menu,
  canEdit,
  onClose,
  onAddNodeAt,
  onAutoLayout,
  onFitView,
  onChaosNode,
  onWrapZone,
  onDuplicateNode,
  onDeleteNode
}) {
  if (!menu) return null;

  // Keep menu comfortably within viewport bounds
  const left = Math.min(menu.x, window.innerWidth - 230);
  const top = Math.min(menu.y, window.innerHeight - 310);

  return (
    <div
      style={{ left, top }}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
      className="atelier-panel fixed z-40 w-56 rounded-[2px] p-1.5 shadow-2xl"
    >
      {menu.node ? (
        <>
          <div className="truncate border-b border-[var(--border-hairline)] px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-sea">
            {menu.node.data?.label || menu.node.id}
          </div>
          <button
            type="button"
            onClick={() => {
              onChaosNode(menu.node.id);
              onClose();
            }}
            className="mt-1 flex w-full items-center gap-2 rounded-[2px] px-2.5 py-2 text-left font-mono text-[10px] font-semibold text-vermilion transition hover:bg-vermilion/15"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>CHAOS TEST (KILL NODE)</span>
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => {
                  onWrapZone();
                  onClose();
                }}
                className="flex w-full items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-left font-mono text-[10px] text-ink transition hover:bg-[var(--bg-surface)] hover:text-sea"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Wrap in Cloud VPC Zone</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDuplicateNode(menu.node.id);
                  onClose();
                }}
                className="flex w-full items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-left font-mono text-[10px] text-ink transition hover:bg-[var(--bg-surface)] hover:text-sea"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Duplicate Component</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteNode(menu.node.id);
                  onClose();
                }}
                className="mt-1 flex w-full items-center gap-2 border-t border-[var(--border-hairline)] px-2.5 py-2 text-left font-mono text-[10px] text-vermilion transition hover:bg-vermilion/15"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Component</span>
              </button>
            </>
          )}
        </>
      ) : (
        <>
          {canEdit && (
            <>
              <div className="px-2.5 py-1 font-mono text-[9px] font-semibold tracking-[0.16em] text-muted">
                DROP COMPONENT HERE
              </div>
              <div className="grid grid-cols-2 gap-1 px-1 pb-1.5">
                {QUICK_ADD_TYPES.map((typeKey) => (
                  <button
                    key={typeKey}
                    type="button"
                    onClick={() => {
                      onAddNodeAt(typeKey, menu.flowPos);
                      onClose();
                    }}
                    className="flex items-center gap-1 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1.5 text-left font-mono text-[9px] font-semibold text-ink transition hover:border-sea hover:text-sea"
                  >
                    <Plus className="h-2.5 w-2.5 shrink-0 text-sea" />
                    <span className="truncate">{NODE_META[typeKey].shortLabel}</span>
                  </button>
                ))}
              </div>
              <div className="border-t border-[var(--border-hairline)] pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onAutoLayout("LR");
                    onClose();
                  }}
                  className="flex w-full items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-left font-mono text-[10px] text-ink transition hover:bg-[var(--bg-surface)] hover:text-sea"
                >
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span>Auto-Layout Horizontal (LR)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onAutoLayout("TB");
                    onClose();
                  }}
                  className="flex w-full items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-left font-mono text-[10px] text-ink transition hover:bg-[var(--bg-surface)] hover:text-sea"
                >
                  <LayoutGrid className="h-3.5 w-3.5 rotate-90" />
                  <span>Auto-Layout Layered (TB)</span>
                </button>
              </div>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              onFitView();
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-[2px] px-2.5 py-1.5 text-left font-mono text-[10px] text-muted transition hover:bg-[var(--bg-surface)] hover:text-ink"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>Fit Canvas to View</span>
          </button>
        </>
      )}
    </div>
  );
}
