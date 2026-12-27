import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ReactFlowProvider } from "@xyflow/react";
import {
  ArrowLeft,
  Check,
  Copy,
  GitFork,
  Loader2,
  Moon,
  Pencil,
  Save,
  Share2,
  Sparkles,
  Sun,
  Wand2
} from "lucide-react";
import { api } from "../services/api.js";
import { connectBoardSocket, disconnectBoardSocket } from "../services/socket.js";
import { useAuthStore } from "../store/useAuthStore.js";
import { useBoardStore } from "../store/useBoardStore.js";
import { useCollabStore } from "../store/useCollabStore.js";
import { useAIStore } from "../store/useAIStore.js";
import { WhiteboardCanvas } from "../components/canvas/WhiteboardCanvas.jsx";
import { SnapshotDrawer } from "../components/canvas/SnapshotDrawer.jsx";
import { CollaboratorBar } from "../components/canvas/CollaboratorBar.jsx";
import { ShareModal } from "../components/layout/ShareModal.jsx";

export function BoardPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const theme = useAuthStore((s) => s.theme);
  const toggleTheme = useAuthStore((s) => s.toggleTheme);

  const board = useBoardStore((s) => s.board);
  const saveStatus = useBoardStore((s) => s.saveStatus);
  const errorMessage = useBoardStore((s) => s.errorMessage);
  const canEdit = useBoardStore((s) => s.canEdit());
  const loadBoard = useBoardStore((s) => s.loadBoard);
  const resetBoard = useBoardStore((s) => s.resetBoard);
  const setTitle = useBoardStore((s) => s.setTitle);
  const saveBoard = useBoardStore((s) => s.saveBoard);
  const updateBoardMeta = useBoardStore((s) => s.updateBoardMeta);
  const applyRemoteDelta = useBoardStore((s) => s.applyRemoteDelta);
  const applyBoardRestored = useBoardStore((s) => s.applyBoardRestored);

  const setConnectionStatus = useCollabStore((s) => s.setConnectionStatus);
  const setActiveUsers = useCollabStore((s) => s.setActiveUsers);
  const updateCursor = useCollabStore((s) => s.updateCursor);
  const updatePeerSelection = useCollabStore((s) => s.updatePeerSelection);
  const addChatMessage = useCollabStore((s) => s.addChatMessage);
  const resetCollab = useCollabStore((s) => s.resetCollab);

  const aiSidebarOpen = useAIStore((s) => s.sidebarOpen);
  const setAiSidebarOpen = useAIStore((s) => s.setSidebarOpen);
  const fetchAIHistory = useAIStore((s) => s.fetchHistory);
  const setRemoteReviewStarted = useAIStore((s) => s.setRemoteReviewStarted);
  const setRemoteReviewCompleted = useAIStore((s) => s.setRemoteReviewCompleted);
  const resetAI = useAIStore((s) => s.resetAI);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [snapshotsOpen, setSnapshotsOpen] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [forking, setForking] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    api
      .get(`/api/boards/${roomId}`)
      .then(({ data }) => {
        if (active) {
          loadBoard(data.board);
          fetchAIHistory(data.board.id);
        }
      })
      .catch((err) => {
        if (active) setLoadError(err.response?.data?.error?.message || "Unable to open blueprint");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      resetBoard();
      resetCollab();
      resetAI();
    };
  }, [roomId, loadBoard, resetBoard, resetCollab, resetAI, fetchAIHistory]);

  // Real-time Socket.io room lifecycle
  useEffect(() => {
    if (!board?.roomId) return undefined;
    const socket = connectBoardSocket(accessToken);
    setConnectionStatus("reconnecting");

    socket.on("connect", () => {
      setConnectionStatus("connected");
      socket.emit("join-room", { roomId: board.roomId });
    });

    socket.on("disconnect", () => {
      setConnectionStatus("offline");
    });

    socket.io.on("reconnect_attempt", () => {
      setConnectionStatus("reconnecting");
    });

    socket.on("room-state", (state) => {
      if (Array.isArray(state.activeUsers)) {
        setActiveUsers(state.activeUsers);
      }
      if (state.version && state.version > (useBoardStore.getState().board?.version || 0)) {
        applyBoardRestored({
          version: state.version,
          nodes: state.nodes,
          edges: state.edges
        });
      }
    });

    socket.on("room-users", ({ users }) => {
      setActiveUsers(users || []);
    });

    socket.on("canvas-delta", (delta) => {
      applyRemoteDelta(delta);
    });

    socket.on("delta-ack", ({ version }) => {
      if (version && version > (useBoardStore.getState().board?.version || 0)) {
        updateBoardMeta({ version });
      }
    });

    socket.on("board-restored", (payload) => {
      applyBoardRestored(payload);
    });

    socket.on("cursor-move", (cursor) => {
      updateCursor(cursor);
    });

    socket.on("selection-change", (sel) => {
      updatePeerSelection(sel);
    });

    socket.on("room-chat", (msg) => {
      addChatMessage(msg);
    });

    socket.on("ai-review-started", () => {
      setRemoteReviewStarted();
    });

    socket.on("ai-review-completed", ({ review }) => {
      if (review) setRemoteReviewCompleted(review);
    });

    return () => {
      socket.emit("leave-room", { roomId: board.roomId });
      disconnectBoardSocket();
      resetCollab();
    };
  }, [
    board?.roomId,
    accessToken,
    setConnectionStatus,
    setActiveUsers,
    updateBoardMeta,
    applyRemoteDelta,
    applyBoardRestored,
    updateCursor,
    updatePeerSelection,
    addChatMessage,
    setRemoteReviewStarted,
    setRemoteReviewCompleted,
    resetCollab
  ]);

  // Debounced auto-save (3s after last edit for authorized editors)
  useEffect(() => {
    if (saveStatus !== "dirty" || !canEdit) return undefined;
    const timer = window.setTimeout(() => {
      saveBoard();
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [saveStatus, canEdit, saveBoard]);

  // EDGE-08: Warn before closing/refreshing tab when unsaved canvas edits exist
  useEffect(() => {
    if (saveStatus !== "dirty" || !canEdit) return undefined;
    function onBeforeUnload(e) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [saveStatus, canEdit]);

  async function handleCopyInvite() {
    await navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 1800);
  }

  async function handleFork() {
    if (!user) {
      navigate("/auth", { state: { from: `/board/${roomId}` } });
      return;
    }
    setForking(true);
    try {
      const { data } = await api.post(`/api/boards/${roomId}/fork`);
      navigate(`/board/${data.board.roomId}`);
    } catch {
      setForking(false);
    }
  }

  if (loading) {
    return (
      <div className="dot-grid-bg flex min-h-screen items-center justify-center">
        <div className="atelier-panel flex items-center gap-2.5 rounded-[2px] px-5 py-2.5 font-mono text-[10px] tracking-[0.22em] text-muted">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-sea" />
          <span>LOADING BLUEPRINT {roomId}...</span>
        </div>
      </div>
    );
  }

  if (loadError || !board) {
    return (
      <div className="dot-grid-bg flex min-h-screen flex-col items-center justify-center p-6 text-center">
        <div className="atelier-panel max-w-md rounded-[2px] p-8">
          <div className="font-mono text-[10px] tracking-[0.22em] text-vermilion">
            ACCESS RESTRICTED
          </div>
          <h1 className="mt-2 font-serif text-3xl text-ink">Unable to Open Blueprint</h1>
          <p className="mt-2 text-sm text-muted">{loadError || "Board not found."}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-[2px] bg-vermilion px-5 py-2.5 font-mono text-[10px] tracking-[0.2em] text-[#f2efe9]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>BACK TO ARCHIVE</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isDark = theme === "dark";

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-canvas text-ink">
      {/* Floating Editorial Top Bar */}
      <header className="atelier-panel fixed inset-x-2 top-2 z-30 flex h-12 items-center justify-between gap-1.5 rounded-[2px] px-2.5 sm:inset-x-3 sm:top-3 sm:h-14 sm:gap-3 sm:px-4">
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Link
            to={user ? "/dashboard" : "/"}
            title="Back to Archive"
            className="shrink-0 text-muted transition hover:text-ink"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <span className="hidden h-2 w-2 shrink-0 rounded-full bg-vermilion sm:inline-block" />

          {canEdit ? (
            <label className="group flex min-w-0 items-center gap-1">
              <input
                value={board.title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => saveBoard()}
                aria-label="Blueprint title"
                title="Click to rename blueprint"
                className="min-w-0 max-w-[115px] truncate bg-transparent font-serif text-base text-ink outline-none focus:border-b focus:border-sea sm:max-w-[200px] sm:text-xl md:max-w-[300px]"
              />
              <Pencil className="hidden h-3 w-3 shrink-0 text-muted opacity-40 transition group-hover:opacity-100 sm:inline" />
            </label>
          ) : (
            <span className="max-w-[120px] truncate font-serif text-base text-ink sm:max-w-[240px] sm:text-xl">
              {board.title}
            </span>
          )}

          <span className="hidden items-center gap-1.5 border border-[var(--border-strong)] bg-surface px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-ink md:inline-flex">
            <span
              className={`h-2 w-2 rounded-full ${
                saveStatus === "saved"
                  ? "bg-sea"
                  : saveStatus === "saving"
                    ? "animate-pulse bg-amberwarm"
                    : saveStatus === "dirty"
                      ? "bg-amberwarm"
                      : "bg-vermilion"
              }`}
            />
            <span>
              {saveStatus === "saved"
                ? `SAVED · v${board.version}`
                : saveStatus === "saving"
                  ? "SAVING..."
                  : saveStatus === "dirty"
                    ? "UNSAVED"
                    : "CONFLICT"}
            </span>
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {errorMessage && (
            <span className="hidden font-mono text-[10px] text-vermilion lg:inline">
              {errorMessage}
            </span>
          )}

          <CollaboratorBar />

          {canEdit ? (
            <button
              type="button"
              onClick={() => saveBoard()}
              disabled={saveStatus === "saving"}
              aria-label="Save blueprint"
              title="Save blueprint (Ctrl+S)"
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] p-1.5 font-mono text-[10px] tracking-[0.16em] text-ink transition hover:border-sea hover:text-sea disabled:opacity-50 sm:px-3 sm:py-1.5"
            >
              <Save className="h-3.5 w-3.5 sm:h-3 sm:w-3" />
              <span className="hidden sm:inline">SAVE</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFork}
              disabled={forking}
              className="inline-flex items-center gap-1.5 rounded-[2px] bg-vermilion px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-[0.12em] text-white sm:px-3 sm:text-[11px] sm:tracking-[0.14em]"
            >
              <GitFork className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{forking ? "FORKING..." : "FORK BOARD"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleCopyInvite}
            title="Copy Room Link"
            className="hidden items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] px-2.5 py-1.5 font-mono text-[11px] font-medium tracking-[0.14em] text-ink transition hover:border-sea hover:text-sea sm:inline-flex"
          >
            {copiedLink ? <Check className="h-3.5 w-3.5 text-sea" /> : <Copy className="h-3.5 w-3.5" />}
            <span className="hidden md:inline">{copiedLink ? "COPIED" : "LINK"}</span>
          </button>

          <button
            type="button"
            onClick={() => setShareOpen(true)}
            aria-label="Share blueprint"
            title="Share & Invite"
            className="inline-flex items-center gap-1.5 rounded-[2px] border border-[var(--border-strong)] p-1.5 font-mono text-[11px] font-medium tracking-[0.14em] text-ink transition hover:border-sea hover:text-sea sm:px-2.5 sm:py-1.5"
          >
            <Share2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">SHARE</span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => setGenerateOpen(true)}
              aria-label="Generate with AI"
              title="Generate Architecture Diagram from Text Prompt"
              className="inline-flex items-center gap-1.5 rounded-[2px] border border-sea/60 bg-sea/10 p-1.5 font-mono text-[11px] font-semibold tracking-[0.12em] text-sea transition hover:bg-sea hover:text-white dark:hover:text-[#041319] sm:px-2.5 sm:py-1.5"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">GENERATE</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setSnapshotsOpen(false);
              setAiSidebarOpen(!aiSidebarOpen);
            }}
            aria-label="Review with AI"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[2px] bg-vermilion px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-[0.12em] text-white transition hover:opacity-90 sm:px-3 sm:text-[11px] sm:tracking-[0.14em]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="sm:hidden">AI</span>
            <span className="hidden sm:inline">REVIEW WITH AI</span>
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            title={isDark ? "Switch to Parchment Light" : "Switch to Abyssal Dark"}
            className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-[var(--border-strong)] text-ink transition hover:border-sea hover:text-sea sm:h-8 sm:w-8"
          >
            {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      {/* Main Full-Viewport Interactive React Flow Canvas */}
      <ReactFlowProvider>
        <WhiteboardCanvas
          snapshotsOpen={snapshotsOpen}
          onOpenSnapshots={() => {
            setAiSidebarOpen(false);
            setSnapshotsOpen((v) => !v);
          }}
          generateOpen={generateOpen}
          onOpenGenerate={() => setGenerateOpen(true)}
          onCloseGenerate={() => setGenerateOpen(false)}
        />
      </ReactFlowProvider>

      <SnapshotDrawer open={snapshotsOpen} onClose={() => setSnapshotsOpen(false)} />
      <ShareModal open={shareOpen} onClose={() => setShareOpen(false)} />
    </div>
  );
}
