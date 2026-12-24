import { useEffect, useMemo, useState } from "react";
import { Command, Search } from "lucide-react";
import { NODE_META, NODE_TYPE_LIST } from "@archboard/shared";

export function CommandPalette({
  open,
  onClose,
  onAddNode,
  onAutoLayout,
  onSave,
  onExportMermaid,
  onExportPng,
  onToggleTheme,
  canEdit
}) {
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  const actions = useMemo(() => {
    const nodeActions = canEdit
      ? NODE_TYPE_LIST.map((key) => ({
          id: `add_${key}`,
          group: "Insert Architecture Node",
          label: `Add ${NODE_META[key].label}`,
          meta: NODE_META[key].defaultTag,
          run: () => onAddNode(key)
        }))
      : [];

    const workspaceActions = [
      ...(canEdit
        ? [
            {
              id: "act_layout_lr",
              group: "Canvas Actions",
              label: "Auto-Arrange Diagram (Horizontal)",
              meta: "DAGRE LR",
              run: () => onAutoLayout("LR")
            },
            {
              id: "act_layout_tb",
              group: "Canvas Actions",
              label: "Auto-Arrange Diagram (Vertical)",
              meta: "DAGRE TB",
              run: () => onAutoLayout("TB")
            },
            {
              id: "act_save",
              group: "Canvas Actions",
              label: "Save Blueprint to Server",
              meta: "CTRL+S",
              run: onSave
            }
          ]
        : []),
      {
        id: "act_mmd",
        group: "Exports & View",
        label: "Copy Mermaid.js Flowchart",
        meta: "CLIPBOARD",
        run: onExportMermaid
      },
      {
        id: "act_png",
        group: "Exports & View",
        label: "Download High-Res PNG",
        meta: "2X PNG",
        run: onExportPng
      },
      {
        id: "act_theme",
        group: "Exports & View",
        label: "Toggle Abyssal Dark / Parchment Light Theme",
        meta: "THEME",
        run: onToggleTheme
      }
    ];

    const all = [...nodeActions, ...workspaceActions];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.meta.toLowerCase().includes(q) ||
        a.group.toLowerCase().includes(q)
    );
  }, [canEdit, query, onAddNode, onAutoLayout, onSave, onExportMermaid, onExportPng, onToggleTheme]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-24 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="atelier-panel w-full max-w-lg overflow-hidden rounded-[2px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--border-hairline)] px-4 py-3">
          <Search className="h-4 w-4 text-sea" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "Enter" && actions[0]) {
                actions[0].run();
                onClose();
              }
            }}
            placeholder="Insert node or run action (e.g. Redis, Auto-Arrange, Mermaid)..."
            className="flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
          />
          <span className="border border-[var(--border-hairline)] px-1.5 py-0.5 font-mono text-[9px] text-muted">
            ESC
          </span>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {actions.length === 0 ? (
            <div className="py-8 text-center font-mono text-xs text-muted">No matching actions</div>
          ) : (
            actions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.run();
                  onClose();
                }}
                className="flex w-full items-center justify-between rounded-[2px] px-3 py-2 text-left transition hover:bg-[var(--bg-surface)]"
              >
                <div>
                  <div className="text-xs font-medium text-ink">{item.label}</div>
                  <div className="font-mono text-[9px] text-muted">{item.group}</div>
                </div>
                <span className="font-mono text-[9px] tracking-wider text-sea">{item.meta}</span>
              </button>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--border-hairline)] px-4 py-2 font-mono text-[9px] text-muted">
          <span className="inline-flex items-center gap-1">
            <Command className="h-3 w-3" /> Quick Studio Launcher
          </span>
          <span>ENTER TO RUN</span>
        </div>
      </div>
    </div>
  );
}
