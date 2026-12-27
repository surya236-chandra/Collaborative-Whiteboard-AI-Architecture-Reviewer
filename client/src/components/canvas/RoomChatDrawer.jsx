import { useEffect, useRef, useState } from "react";
import { MapPin, MessageSquare, Send, X } from "lucide-react";
import { useBoardStore } from "../../store/useBoardStore.js";
import { useCollabStore } from "../../store/useCollabStore.js";
import { emitRoomChat } from "../../services/socket.js";

export function RoomChatDrawer({ onJumpToNode }) {
  const roomId = useBoardStore((s) => s.board?.roomId);
  const nodes = useBoardStore((s) => s.nodes);
  const chatOpen = useCollabStore((s) => s.chatOpen);
  const setChatOpen = useCollabStore((s) => s.setChatOpen);
  const chatMessages = useCollabStore((s) => s.chatMessages);

  const [text, setText] = useState("");
  const [pinSelected, setPinSelected] = useState(false);
  const endRef = useRef(null);

  const selectedNode = nodes.find((n) => n.selected);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages.length, chatOpen]);

  if (!chatOpen || !roomId) return null;

  function handleSend(e) {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    emitRoomChat(roomId, clean, pinSelected && selectedNode ? selectedNode.id : null);
    setText("");
    setPinSelected(false);
  }

  return (
    <aside className="atelier-panel fixed bottom-16 right-2 top-16 z-40 flex w-[calc(100vw-16px)] max-w-80 flex-col rounded-[2px] sm:bottom-20 sm:right-3 sm:top-20 sm:z-30 sm:w-80">
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] text-sea">
          <MessageSquare className="h-3.5 w-3.5" />
          <span>ROOM CHAT (EPHEMERAL)</span>
        </div>
        <button
          type="button"
          onClick={() => setChatOpen(false)}
          className="text-muted hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
        {chatMessages.length === 0 ? (
          <p className="py-10 text-center font-mono text-[11px] text-muted">
            No messages yet. Discuss architecture trade-offs or pin comments to any node.
          </p>
        ) : (
          chatMessages.map((m) => {
            const pinned = m.pinnedNodeId ? nodes.find((n) => n.id === m.pinnedNodeId) : null;
            return (
              <div
                key={m.id}
                className="rounded-[2px] border border-[var(--border-hairline)] bg-surface p-2.5"
              >
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="font-semibold" style={{ color: m.color || "#4DD2C6" }}>
                    {m.name}
                  </span>
                  <span className="text-muted">
                    {new Date(m.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit"
                    })}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-xs text-ink">{m.message}</p>
                {m.pinnedNodeId && (
                  <button
                    type="button"
                    onClick={() => onJumpToNode(m.pinnedNodeId)}
                    className="mt-1.5 inline-flex items-center gap-1 rounded-[2px] border border-sea/40 bg-sea/10 px-2 py-0.5 font-mono text-[10px] font-medium text-sea hover:bg-sea/20"
                  >
                    <MapPin className="h-3 w-3" />
                    <span>{pinned?.data?.label || m.pinnedNodeId}</span>
                  </button>
                )}
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="border-t border-[var(--border-hairline)] p-3 space-y-2"
      >
        {selectedNode && (
          <label className="flex cursor-pointer items-center gap-1.5 font-mono text-[10px] text-muted">
            <input
              type="checkbox"
              checked={pinSelected}
              onChange={(e) => setPinSelected(e.target.checked)}
              className="accent-[var(--accent-sea)]"
            />
            <span className="truncate">
              Pin to <strong className="text-ink">{selectedNode.data?.label}</strong>
            </span>
          </label>
        )}
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            placeholder="Message collaborators..."
            className="flex-1 rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-sea"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            className="inline-flex items-center justify-center rounded-[2px] bg-sea px-3 py-2 text-white dark:text-[#041319] disabled:opacity-40"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </form>
    </aside>
  );
}
