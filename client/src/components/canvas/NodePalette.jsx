import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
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
import { NODE_META, NODE_TYPE_LIST, STARTER_TEMPLATE_LIST } from "@archboard/shared";
import { useBoardStore } from "../../store/useBoardStore.js";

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

const TIERS = ["Edge", "Compute", "Data", "Async & AI", "Annotations"];

export function NodePalette({ onAddNode }) {
  const canEdit = useBoardStore((s) => s.canEdit());
  const loadTemplate = useBoardStore((s) => s.loadTemplate);
  const [collapsed, setCollapsed] = useState(false);
  const [tab, setTab] = useState("nodes"); // nodes | templates

  function handleDragStart(e, archType) {
    e.dataTransfer.setData("application/archboard-node", archType);
    e.dataTransfer.effectAllowed = "move";
  }

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        title="Expand Component Palette"
        className="atelier-panel fixed left-3 top-20 z-20 flex h-10 w-10 items-center justify-center rounded-[2px] text-ink transition hover:border-sea"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    );
  }

  return (
    <aside className="atelier-panel fixed left-3 top-20 z-20 flex max-h-[calc(100vh-148px)] w-60 flex-col rounded-[2px]">
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-3 py-2.5">
        <div className="flex gap-3 font-mono text-[11px] font-semibold tracking-[0.14em]">
          <button
            type="button"
            onClick={() => setTab("nodes")}
            className={tab === "nodes" ? "text-sea" : "text-muted hover:text-ink"}
          >
            NODES
          </button>
          <button
            type="button"
            onClick={() => setTab("templates")}
            className={tab === "templates" ? "text-sea" : "text-muted hover:text-ink"}
          >
            TEMPLATES
          </button>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(true)}
          aria-label="Collapse palette"
          className="text-muted hover:text-ink"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      </div>

      {!canEdit && (
        <div className="border-b border-[var(--border-hairline)] bg-vermilion/15 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-vermilion">
          READ-ONLY VIEWER MODE
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-2.5">
        {tab === "nodes" ? (
          <div className="space-y-3.5">
            {TIERS.map((tier) => {
              const items = NODE_TYPE_LIST.filter((t) => NODE_META[t].tier === tier);
              return (
                <div key={tier}>
                  <div className="mb-1.5 px-1 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                    {tier}
                  </div>
                  <div className="space-y-1">
                    {items.map((typeKey) => {
                      const meta = NODE_META[typeKey];
                      const Icon = ICON_MAP[typeKey] || Server;
                      return (
                        <button
                          key={typeKey}
                          type="button"
                          disabled={!canEdit}
                          draggable={canEdit}
                          onDragStart={(e) => handleDragStart(e, typeKey)}
                          onClick={() => onAddNode(typeKey)}
                          className="group flex w-full items-center gap-2.5 rounded-[2px] border border-transparent px-2 py-1.5 text-left transition hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface)] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <span
                            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[2px]"
                            style={{ backgroundColor: `${meta.accent}1f`, color: meta.accent }}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-semibold text-ink">
                              {meta.shortLabel}
                            </div>
                            <div className="truncate font-mono text-[10px] text-muted">
                              {meta.defaultTag}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-2">
            <p className="px-1 font-mono text-[9px] leading-relaxed text-muted">
              Load a starter system directly onto this canvas (undoable via Ctrl+Z):
            </p>
            {STARTER_TEMPLATE_LIST.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                disabled={!canEdit}
                onClick={() => loadTemplate(tpl.id)}
                className="w-full rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)]/70 p-2.5 text-left transition hover:border-sea disabled:opacity-50"
              >
                <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-sea">
                  {tpl.badge}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-ink">{tpl.title}</div>
                <div className="mt-1 line-clamp-2 text-[10px] text-muted">{tpl.subtitle}</div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="border-t border-[var(--border-hairline)] px-3 py-2 font-mono text-[10px] font-medium text-muted">
        DRAG OR CLICK · <span className="font-semibold text-ink">CTRL+K</span> SEARCH
      </div>
    </aside>
  );
}
