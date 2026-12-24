import { useEffect, useState } from "react";
import { History, Loader2, RotateCcw, Save, X } from "lucide-react";
import { api } from "../../services/api.js";
import { useBoardStore } from "../../store/useBoardStore.js";

export function SnapshotDrawer({ open, onClose }) {
  const board = useBoardStore((s) => s.board);
  const canEdit = useBoardStore((s) => s.canEdit());
  const saveBoard = useBoardStore((s) => s.saveBoard);
  const loadBoard = useBoardStore((s) => s.loadBoard);

  const [snapshots, setSnapshots] = useState([]);
  const [label, setLabel] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function fetchSnapshots() {
    if (!board?.roomId) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/api/boards/${board.roomId}/snapshots`);
      setSnapshots(data.snapshots || []);
    } catch (err) {
      setError(err.response?.data?.error?.message || "Could not load snapshots");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) fetchSnapshots();
  }, [open, board?.roomId]);

  if (!open || !board) return null;

  async function handleCreate(e) {
    e.preventDefault();
    if (!label.trim()) return;
    setBusy(true);
    setError("");
    try {
      await saveBoard();
      await api.post(`/api/boards/${board.roomId}/snapshots`, { label: label.trim() });
      setLabel("");
      await fetchSnapshots();
    } catch (err) {
      setError(err.response?.data?.error?.message || "Failed to create snapshot");
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore(snapshotId) {
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post(
        `/api/boards/${board.roomId}/snapshots/${snapshotId}/restore`
      );
      loadBoard({ ...board, ...data.board });
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || "Restore failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="atelier-panel fixed right-3 top-20 z-30 flex max-h-[calc(100vh-148px)] w-80 flex-col rounded-[2px]">
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] text-sea">
          <History className="h-3.5 w-3.5" />
          <span>SNAPSHOTS ({snapshots.length}/10)</span>
        </div>
        <button type="button" onClick={onClose} className="text-muted hover:text-ink">
          <X className="h-4 w-4" />
        </button>
      </div>

      {canEdit && (
        <form
          onSubmit={handleCreate}
          className="flex gap-2 border-b border-[var(--border-hairline)] p-3"
        >
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. v1 Monolith baseline"
            maxLength={80}
            className="flex-1 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-xs text-ink outline-none focus:border-sea"
          />
          <button
            type="submit"
            disabled={busy || !label.trim()}
            className="inline-flex items-center gap-1 rounded-[2px] bg-sea px-3 py-1.5 font-mono text-[10px] font-semibold text-white dark:text-[#041319] disabled:opacity-50"
          >
            <Save className="h-3 w-3" />
            <span>SAVE</span>
          </button>
        </form>
      )}

      {error && (
        <div className="border-b border-vermilion/30 bg-vermilion/10 px-3 py-2 font-mono text-[10px] text-vermilion">
          {error}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-3">
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-4 w-4 animate-spin text-sea" />
          </div>
        ) : snapshots.length === 0 ? (
          <p className="py-8 text-center font-mono text-[10px] text-muted">
            No saved milestones yet. Save up to 10 snapshots per board.
          </p>
        ) : (
          <div className="space-y-2">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-ink">{snap.label}</div>
                    <div className="mt-0.5 font-mono text-[9px] text-muted">
                      v{snap.version} · {snap.nodeCount} nodes · {snap.edgeCount} edges
                    </div>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleRestore(snap.id)}
                      title="Restore this snapshot"
                      className="inline-flex items-center gap-1 rounded-[2px] border border-[var(--border-strong)] px-2 py-1 font-mono text-[9px] text-ink hover:border-sea hover:text-sea"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>RESTORE</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
