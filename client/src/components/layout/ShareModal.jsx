import { useState } from "react";
import { Check, Copy, Globe, Lock, Trash2, UserPlus, X } from "lucide-react";
import { api } from "../../services/api.js";
import { useBoardStore } from "../../store/useBoardStore.js";

export function ShareModal({ open, onClose }) {
  const board = useBoardStore((s) => s.board);
  const updateBoardMeta = useBoardStore((s) => s.updateBoardMeta);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  if (!open || !board) return null;
  const isOwner = board.role === "owner";
  const shareUrl = `${window.location.origin}/board/${board.roomId}`;

  async function handleCopy() {
    await navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  async function patchSharing(payload) {
    setBusy(true);
    setMsg("");
    try {
      const { data } = await api.patch(`/api/boards/${board.roomId}/sharing`, payload);
      updateBoardMeta(data.board);
      setEmail("");
    } catch (err) {
      setMsg(err.response?.data?.error?.message || "Failed to update sharing settings");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="atelier-panel max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[2px] p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[var(--border-hairline)] pb-4">
          <div>
            <div className="font-mono text-[9px] tracking-[0.22em] text-sea">
              COLLABORATION // RBAC
            </div>
            <h2 className="mt-1 font-serif text-2xl text-ink">Share Blueprint</h2>
          </div>
          <button type="button" onClick={onClose} className="text-muted hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Copy Shareable Link */}
        <div className="mt-4">
          <div className="mb-1.5 font-mono text-[9px] tracking-[0.2em] text-muted">ROOM URL</div>
          <div className="flex gap-2">
            <input
              readOnly
              value={shareUrl}
              className="flex-1 rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-3 py-2 font-mono text-[11px] text-ink outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] px-3 py-2 font-mono text-[10px] text-ink hover:border-sea"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-sea" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? "COPIED" : "COPY"}</span>
            </button>
          </div>
        </div>

        {/* Public Read-Only Toggle */}
        {isOwner && (
          <div className="mt-4 flex items-center justify-between border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3">
            <div className="flex items-center gap-2.5">
              {board.isPublicReadOnly ? (
                <Globe className="h-4 w-4 text-sea" />
              ) : (
                <Lock className="h-4 w-4 text-muted" />
              )}
              <div>
                <div className="text-xs font-medium text-ink">Public Read-Only Link</div>
                <div className="text-[10px] text-muted">
                  Anyone with URL can view &amp; fork to their workspace
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => patchSharing({ isPublicReadOnly: !board.isPublicReadOnly })}
              className={`rounded-[2px] px-3 py-1 font-mono text-[10px] font-semibold tracking-widest transition ${
                board.isPublicReadOnly
                  ? "bg-sea text-white dark:text-[#041319]"
                  : "border border-[var(--border-strong)] text-ink hover:border-sea"
              }`}
            >
              {board.isPublicReadOnly ? "PUBLIC" : "PRIVATE"}
            </button>
          </div>
        )}

        {/* Invite Registered Collaborator */}
        {isOwner && (
          <form
            className="mt-4 space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!email.trim()) return;
              patchSharing({ addCollaborator: { email: email.trim(), role } });
            }}
          >
            <div className="font-mono text-[9px] tracking-[0.2em] text-muted">
              INVITE COLLABORATOR BY EMAIL
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teammate@studio.dev"
                className="flex-1 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-ink outline-none focus:border-sea"
              />
              <div className="flex gap-2">
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="flex-1 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-2 font-mono text-[10px] uppercase text-ink outline-none sm:flex-initial"
                >
                  <option value="editor">Editor</option>
                  <option value="viewer">Viewer</option>
                </select>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center justify-center gap-1 rounded-[2px] bg-vermilion px-3 py-2 font-mono text-[10px] text-[#f2efe9] hover:opacity-90 disabled:opacity-50"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span className="sm:hidden">INVITE</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {msg && (
          <div className="mt-3 border-l-2 border-vermilion bg-vermilion/10 px-3 py-2 font-mono text-[10px] text-vermilion">
            {msg}
          </div>
        )}

        {/* Active Collaborators List */}
        <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
          <div className="mb-2 font-mono text-[9px] tracking-[0.2em] text-muted">
            MEMBERS ({(board.collaborators?.length || 0) + 1})
          </div>
          <div className="max-h-36 space-y-2 overflow-y-auto">
            <div className="flex items-center justify-between text-xs">
              <span className="text-ink">{board.owner?.name || "Board Owner"}</span>
              <span className="font-mono text-[9px] uppercase tracking-wider text-sea">OWNER</span>
            </div>
            {(board.collaborators || []).map((c) => (
              <div key={c.user?.id} className="flex items-center justify-between text-xs">
                <div className="min-w-0">
                  <div className="truncate text-ink">{c.user?.name || c.user?.email}</div>
                  <div className="truncate font-mono text-[9px] text-muted">{c.user?.email}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[9px] uppercase text-muted">{c.role}</span>
                  {isOwner && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => patchSharing({ removeCollaboratorId: c.user?.id })}
                      className="text-muted hover:text-vermilion"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
