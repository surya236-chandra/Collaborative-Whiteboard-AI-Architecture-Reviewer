import { useCallback, useEffect, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  useReactFlow
} from "@xyflow/react";
import { NODE_META } from "@archboard/shared";
import { useAuthStore } from "../../store/useAuthStore.js";
import { useBoardStore } from "../../store/useBoardStore.js";
import { useCollabStore } from "../../store/useCollabStore.js";
import { useAIStore } from "../../store/useAIStore.js";
import {
  emitCursorMove,
  emitSelectionChange,
  emitViewportSync,
  getBoardSocket
} from "../../services/socket.js";
import { computeAutoLayout } from "../../utils/autoLayout.js";
import {
  copyBoardMermaid,
  exportBoardJson,
  exportBoardMarkdownRfc,
  exportCanvasPng,
  exportCanvasSvg
} from "../../utils/exportBoard.js";
import { CustomArchNode } from "./CustomArchNode.jsx";
import { CloudZoneNode } from "./CloudZoneNode.jsx";
import { FlowEdge } from "./FlowEdge.jsx";
import { NodePalette } from "./NodePalette.jsx";
import { CanvasToolbar } from "./CanvasToolbar.jsx";
import { CommandPalette } from "./CommandPalette.jsx";
import { LiveCursors } from "./LiveCursors.jsx";
import { RoomChatDrawer } from "./RoomChatDrawer.jsx";
import { AISidebar } from "../ai/AISidebar.jsx";
import { GenerateDiagramModal } from "../ai/GenerateDiagramModal.jsx";

const nodeTypes = {
  archNode: CustomArchNode,
  cloudZone: CloudZoneNode
};

const edgeTypes = {
  flowEdge: FlowEdge
};

export function WhiteboardCanvas({ onOpenSnapshots, generateOpen, onCloseGenerate }) {
  const wrapperRef = useRef(null);
  const applyingFollowRef = useRef(false);
  const { screenToFlowPosition, zoomIn, zoomOut, fitView, getZoom, setViewport } = useReactFlow();

  const theme = useAuthStore((s) => s.theme);
  const toggleTheme = useAuthStore((s) => s.toggleTheme);
  const followUserId = useCollabStore((s) => s.followUserId);
  const clearFollow = useCollabStore((s) => s.clearFollow);
  const isReviewing = useAIStore((s) => s.isReviewing);

  const board = useBoardStore((s) => s.board);
  const nodes = useBoardStore((s) => s.nodes);
  const edges = useBoardStore((s) => s.edges);
  const staticAnalysis = useBoardStore((s) => s.staticAnalysis);
  const canEdit = useBoardStore((s) => s.canEdit());
  const onNodesChange = useBoardStore((s) => s.onNodesChange);
  const onEdgesChange = useBoardStore((s) => s.onEdgesChange);
  const onConnect = useBoardStore((s) => s.onConnect);
  const addNode = useBoardStore((s) => s.addNode);
  const setGraph = useBoardStore((s) => s.setGraph);
  const setHighlights = useBoardStore((s) => s.setHighlights);
  const pushHistory = useBoardStore((s) => s.pushHistory);
  const undo = useBoardStore((s) => s.undo);
  const redo = useBoardStore((s) => s.redo);
  const duplicateSelected = useBoardStore((s) => s.duplicateSelected);
  const deleteSelected = useBoardStore((s) => s.deleteSelected);
  const saveBoard = useBoardStore((s) => s.saveBoard);

  const [zoom, setZoom] = useState(1);
  const [cursorFlow, setCursorFlow] = useState({ x: 0, y: 0 });
  const [cmdOpen, setCmdOpen] = useState(false);

  // Follow Mode: mirror followed collaborator's viewport smoothly
  useEffect(() => {
    const socket = getBoardSocket();
    if (!socket || !followUserId) return undefined;

    function onViewportSync(evt) {
      if (evt.userId !== followUserId) return;
      applyingFollowRef.current = true;
      setViewport({ x: evt.x, y: evt.y, zoom: evt.zoom }, { duration: 120 });
      setZoom(evt.zoom);
      window.setTimeout(() => {
        applyingFollowRef.current = false;
      }, 150);
    }

    socket.on("viewport-sync", onViewportSync);
    return () => socket.off("viewport-sync", onViewportSync);
  }, [followUserId, setViewport]);

  // Keyboard shortcuts (Ctrl+Z, Ctrl+Y, Ctrl+K, Ctrl+S, Ctrl+D, Delete)
  useEffect(() => {
    function onKeyDown(e) {
      const tag = document.activeElement?.tagName;
      const isInput = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveBoard();
        return;
      }
      if (isInput) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        duplicateSelected();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        deleteSelected();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo, duplicateSelected, deleteSelected, saveBoard]);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  }, []);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      if (!canEdit) return;
      const archType = e.dataTransfer.getData("application/archboard-node");
      if (!archType) return;
      const pos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      addNode(archType, pos);
    },
    [canEdit, screenToFlowPosition, addNode]
  );

  const handleAddNodeCenter = useCallback(
    (archType) => {
      const rect = wrapperRef.current?.getBoundingClientRect();
      const pos = rect
        ? screenToFlowPosition({
            x: rect.left + rect.width * 0.5 + (Math.random() - 0.5) * 90,
            y: rect.top + rect.height * 0.45 + (Math.random() - 0.5) * 80
          })
        : { x: 240, y: 180 };
      addNode(archType, pos);
    },
    [screenToFlowPosition, addNode]
  );

  const handleAutoLayout = useCallback(
    (dir = "LR") => {
      const laidOut = computeAutoLayout(nodes, edges, dir);
      setGraph(laidOut, edges);
      window.setTimeout(() => fitView({ padding: 0.2, duration: 380 }), 40);
    },
    [nodes, edges, setGraph, fitView]
  );

  const handleFocusFinding = useCallback(
    (finding) => {
      const nIds = finding.affectedNodeIds || [];
      const eIds = finding.affectedEdgeIds || [];
      setHighlights(nIds, eIds);
      if (nIds.length > 0) {
        fitView({
          nodes: nIds.map((id) => ({ id })),
          padding: 0.65,
          duration: 450,
          maxZoom: 1.3
        });
      }
    },
    [setHighlights, fitView]
  );

  const handleImportJson = useCallback(
    async (file) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
          setGraph(parsed.nodes, parsed.edges);
          window.setTimeout(() => fitView({ padding: 0.2, duration: 350 }), 40);
        }
      } catch {
        // Invalid JSON ignored safely
      }
    },
    [setGraph, fitView]
  );

  const handleJumpToNode = useCallback(
    (nodeId) => {
      setHighlights([nodeId], []);
      fitView({ nodes: [{ id: nodeId }], padding: 0.65, duration: 400, maxZoom: 1.3 });
    },
    [setHighlights, fitView]
  );

  const handleLocateElements = useCallback(
    (nodeIds = [], edgeIds = []) => {
      setHighlights(nodeIds, edgeIds);
      if (nodeIds.length > 0) {
        fitView({
          nodes: nodeIds.map((id) => ({ id })),
          padding: 0.65,
          duration: 450,
          maxZoom: 1.25
        });
      }
    },
    [setHighlights, fitView]
  );

  const bgHex = theme === "dark" ? "#041319" : "#EAE6DD";

  return (
    <div
      ref={wrapperRef}
      onPointerMove={(e) => {
        const p = screenToFlowPosition({ x: e.clientX, y: e.clientY });
        setCursorFlow({ x: Math.round(p.x), y: Math.round(p.y) });
        if (board?.roomId) emitCursorMove(board.roomId, p.x, p.y);
      }}
      className="relative h-screen w-screen overflow-hidden bg-canvas"
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeDragStart={() => {
          if (canEdit) pushHistory();
        }}
        onSelectionChange={({ nodes: selNodes }) => {
          if (board?.roomId) {
            emitSelectionChange(
              board.roomId,
              (selNodes || []).map((n) => n.id)
            );
          }
        }}
        onMove={(_evt, viewport) => {
          if (!applyingFollowRef.current && board?.roomId) {
            emitViewportSync(board.roomId, viewport);
          }
        }}
        onMoveEnd={(_evt, viewport) => {
          setZoom(viewport?.zoom ?? getZoom());
          if (!applyingFollowRef.current && followUserId) {
            clearFollow();
          }
        }}
        onPaneClick={() => setHighlights([], [])}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        nodesDraggable={canEdit}
        nodesConnectable={canEdit}
        elementsSelectable
        snapToGrid
        snapGrid={[16, 16]}
        fitView
        fitViewOptions={{ padding: 0.25 }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={22}
          size={1.2}
          color={theme === "dark" ? "rgba(184,209,216,0.24)" : "rgba(15,19,22,0.18)"}
        />
        <MiniMap
          pannable
          zoomable
          nodeColor={(n) => NODE_META[n.data?.archType]?.accent || "#4DD2C6"}
          maskColor={theme === "dark" ? "rgba(4,19,25,0.68)" : "rgba(237,233,224,0.68)"}
          style={{ bottom: 16, right: 16 }}
        />
        <LiveCursors />
      </ReactFlow>

      {/* Living AI Scan Sweep Overlay while Gemini audits the blueprint */}
      {isReviewing && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-20 overflow-hidden"
        >
          <div className="h-24 w-full animate-[scan-sweep_2.2s_linear_infinite] bg-gradient-to-b from-transparent via-sea/20 to-transparent" />
        </div>
      )}

      <RoomChatDrawer onJumpToNode={handleJumpToNode} />

      <AISidebar
        onLocateElements={handleLocateElements}
        onAfterPatch={(addedIds) => {
          window.setTimeout(() => {
            fitView({
              nodes: addedIds.map((id) => ({ id })),
              padding: 0.85,
              duration: 420,
              maxZoom: 1.2
            });
          }, 80);
        }}
      />

      <GenerateDiagramModal
        open={generateOpen}
        onClose={onCloseGenerate}
        onGenerated={() => window.setTimeout(() => fitView({ padding: 0.22, duration: 420 }), 60)}
      />

      {/* Left Draggable Node Palette */}
      <NodePalette onAddNode={handleAddNodeCenter} />

      {/* Bottom-Center Floating Atelier Dock */}
      <CanvasToolbar
        zoom={zoom}
        onZoomIn={() => {
          zoomIn({ duration: 200 });
          window.setTimeout(() => setZoom(getZoom()), 220);
        }}
        onZoomOut={() => {
          zoomOut({ duration: 200 });
          window.setTimeout(() => setZoom(getZoom()), 220);
        }}
        onFitView={() => {
          fitView({ padding: 0.22, duration: 320 });
          window.setTimeout(() => setZoom(getZoom()), 340);
        }}
        onAutoLayout={handleAutoLayout}
        onOpenCommand={() => setCmdOpen(true)}
        onOpenSnapshots={onOpenSnapshots}
        onFocusFinding={handleFocusFinding}
        onExportPng={() =>
          exportCanvasPng(wrapperRef.current?.querySelector(".react-flow"), board?.title, bgHex)
        }
        onExportSvg={() =>
          exportCanvasSvg(wrapperRef.current?.querySelector(".react-flow"), board?.title, bgHex)
        }
        onCopyMermaid={() => copyBoardMermaid(nodes, edges)}
        onExportJson={() => exportBoardJson(board?.title || "blueprint", nodes, edges)}
        onExportMarkdown={() =>
          exportBoardMarkdownRfc({
            title: board?.title || "Architecture Blueprint",
            nodes,
            edges,
            staticAnalysis
          })
        }
        onImportJson={handleImportJson}
      />

      {/* Bottom-Left Abyssal Coordinate Telemetry Strip */}
      <div className="pointer-events-none fixed bottom-4 left-4 z-20 hidden rounded-[2px] bg-[var(--bg-glass)] px-2.5 py-1 font-mono text-[11px] font-medium tracking-[0.14em] text-ink backdrop-blur-sm lg:block">
        X: {cursorFlow.x} &nbsp;·&nbsp; Y: {cursorFlow.y} &nbsp;·&nbsp; ZOOM{" "}
        {Math.round(zoom * 100)}% &nbsp;·&nbsp; REV v{board?.version || 1} &nbsp;·&nbsp;{" "}
        <span className="font-semibold text-sea">ONLINE ●</span>
      </div>

      {/* Ctrl+K Spotlight Command Palette */}
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onAddNode={handleAddNodeCenter}
        onAutoLayout={handleAutoLayout}
        onSave={saveBoard}
        onExportMermaid={() => copyBoardMermaid(nodes, edges)}
        onExportPng={() =>
          exportCanvasPng(wrapperRef.current?.querySelector(".react-flow"), board?.title, bgHex)
        }
        onToggleTheme={toggleTheme}
        canEdit={canEdit}
      />
    </div>
  );
}
