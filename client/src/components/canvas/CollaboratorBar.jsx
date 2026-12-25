import { Eye, MessageSquare } from "lucide-react";
import { useAuthStore } from "../../store/useAuthStore.js";
import { useCollabStore } from "../../store/useCollabStore.js";

export function CollaboratorBar() {
  const currentUserId = useAuthStore((s) => s.user?.id);
  const connectionStatus = useCollabStore((s) => s.connectionStatus);
  const activeUsers = useCollabStore((s) => s.activeUsers);
  const followUserId = useCollabStore((s) => s.followUserId);
  const toggleFollowUser = useCollabStore((s) => s.toggleFollowUser);
  const unreadChatCount = useCollabStore((s) => s.unreadChatCount);
  const chatOpen = useCollabStore((s) => s.chatOpen);
  const setChatOpen = useCollabStore((s) => s.setChatOpen);

  // Deduplicate by userId so same account in 2 tabs shows cleanly
  const uniquePeers = [];
  const seen = new Set();
  for (const u of activeUsers) {
    if (!seen.has(u.userId)) {
      seen.add(u.userId);
      uniquePeers.push(u);
    }
  }

  return (
    <div className="flex items-center gap-2">
      {/* Connection State Indicator */}
      <span
        title={`Realtime sync: ${connectionStatus}`}
        className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[2px] border border-[var(--border-hairline)] bg-surface px-2 py-1 font-mono text-[10px] font-semibold tracking-[0.12em] text-ink xl:inline-flex"
      >
        <span
          className={`h-2 w-2 rounded-full ${
            connectionStatus === "connected"
              ? "bg-sea"
              : connectionStatus === "reconnecting"
                ? "animate-pulse bg-amberwarm"
                : "bg-vermilion"
          }`}
        />
        <span>
          {connectionStatus === "connected"
            ? `${uniquePeers.length || 1} LIVE`
            : connectionStatus === "reconnecting"
              ? "SYNCING"
              : "OFFLINE"}
        </span>
      </span>

      {/* Active Collaborator Avatars (Click peer to toggle Follow Mode) */}
      {uniquePeers.length > 0 && (
        <div className="hidden items-center -space-x-1.5 md:flex">
          {uniquePeers.slice(0, 5).map((u) => {
            const isSelf = u.userId === currentUserId;
            const isFollowing = followUserId === u.userId;
            return (
              <button
                key={u.userId}
                type="button"
                disabled={isSelf}
                onClick={() => !isSelf && toggleFollowUser(u.userId)}
                title={
                  isSelf
                    ? `${u.name} (You)`
                    : isFollowing
                      ? `Stop following ${u.name}`
                      : `Click to Follow ${u.name}'s viewport`
                }
                className={`relative flex h-7 w-7 items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold text-[#041319] transition ${
                  isFollowing
                    ? "z-10 scale-110 border-white ring-2 ring-sea"
                    : "border-canvas hover:z-10 hover:scale-105"
                } ${isSelf ? "cursor-default" : "cursor-pointer"}`}
                style={{ backgroundColor: u.color || "#4DD2C6" }}
              >
                {(u.name || "A")[0].toUpperCase()}
              </button>
            );
          })}
        </div>
      )}

      {followUserId && (
        <button
          type="button"
          onClick={() => toggleFollowUser(followUserId)}
          className="inline-flex items-center gap-1 rounded-[2px] border border-sea bg-sea/15 px-2 py-1 font-mono text-[10px] font-semibold text-sea"
        >
          <Eye className="h-3 w-3" />
          <span>FOLLOWING</span>
        </button>
      )}

      {/* Room Chat Drawer Toggle */}
      <button
        type="button"
        onClick={() => setChatOpen(!chatOpen)}
        title="Room Chat & Pinned Node Notes"
        className={`relative inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1.5 font-mono text-[11px] font-medium transition ${
          chatOpen
            ? "border-sea bg-sea/15 text-sea"
            : "border-[var(--border-strong)] text-ink hover:border-sea hover:text-sea"
        }`}
      >
        <MessageSquare className="h-3.5 w-3.5" />
        <span className="hidden lg:inline">CHAT</span>
        {unreadChatCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-vermilion px-1 font-mono text-[9px] font-bold text-white">
            {unreadChatCount}
          </span>
        )}
      </button>
    </div>
  );
}
