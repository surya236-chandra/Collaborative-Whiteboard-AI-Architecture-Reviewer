import { useCallback, useEffect, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  useReactFlow
} from "@xyflow/react";
import { NODE_META, NODE_TYPES, STARTER_TEMPLATE_LIST } from "@archboard/shared";
import { Activity, Globe, Layers, Wand2, Zap } from "lucide-react";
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
import { computeAutoLayout, normalizeEdgesForDirection } from "../../utils/autoLayout.js";
import {
  copyBoardMermaid,
  exportBoardDockerCompose,
  exportBoardJson,
  exportBoardMarkdownRfc,
  exportBoardTerraform,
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
import { SelectionInspector } from "./SelectionInspector.jsx";
import { CapacityEstimatorDrawer } from "./CapacityEstimatorDrawer.jsx";
import { CanvasContextMenu } from "./CanvasContextMenu.jsx";
import { MultiSelectBar } from "./MultiSelectBar.jsx";
import { AISidebar } from "../ai/AISidebar.jsx";
import { GenerateDiagramModal } from "../ai/GenerateDiagramModal.jsx";

const nodeTypes = {
  archNode: CustomArchNode,
  cloudZone: CloudZoneNode
};

const edgeTypes = {
  flowEdge: FlowEdge
};

export function WhiteboardCanvas({
  snapshotsOpen = false,
  onOpenSnapshots,
  generateOpen,
  onOpenGenerate,
  onCloseGenerate
}) {
  const wrapperRef = useRef(null);
  const applyingFollowRef = useRef(false);
  const simTimersRef = useRef([]);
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
  const loadTemplate = useBoardStore((s) => s.loadTemplate);
  const setGraph = useBoardStore((s) => s.setGraph);
  const setHighlights = useBoardStore((s) => s.setHighlights);
  const setSimulationState = useBoardStore((s) => s.setSimulationState);
  const chaosReport = useBoardStore((s) => s.chaosReport);
  const runChaosOnNode = useBoardStore((s) => s.runChaosOnNode);
  const clearChaos = useBoardStore((s) => s.clearChaos);
  const wrapSelectedInZone = useBoardStore((s) => s.wrapSelectedInZone);
  const duplicateNodeById = useBoardStore((s) => s.duplicateNodeById);
  const deleteNodeById = useBoardStore((s) => s.deleteNodeById);
  const selectAllNodes = useBoardStore((s) => s.selectAllNodes);
  const clearCanvas = useBoardStore((s) => s.clearCanvas);
  const pushHistory = useBoardStore((s) => s.pushHistory);
  const undo = useBoardStore((s) => s.undo);
  const redo = useBoardStore((s) => s.redo);
  const duplicateSelected = useBoardStore((s) => s.duplicateSelected);
  const deleteSelected = useBoardStore((s) => s.deleteSelected);
  const saveBoard = useBoardStore((s) => s.saveBoard);

  const [zoom, setZoom] = useState(1);
  const [cursorFlow, setCursorFlow] = useState({ x: 0, y: 0 });
  const [cmdOpen, setCmdOpen] = useState(false);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [capacityOpen, setCapacityOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const [simStatus, setSimStatus] = useState(null); // { active, text }

  const stopSimulation = useCallback(() => {
    simTimersRef.current.forEach((id) => window.clearTimeout(id));
    simTimersRef.current = [];
    setSimulationState([], []);
    setSimStatus(null);
  }, [setSimulationState]);

  useEffect(() => () => stopSimulation(), [stopSimulation]);

  const handleToggleSimulate = useCallback(() => {
    if (simStatus?.active) {
      stopSimulation();
      return;
    }
    const archNodes = nodes.filter(
      (n) => n.data?.archType !== NODE_TYPES.ZONE && n.data?.archType !== NODE_TYPES.NOTE
    );
    if (!archNodes.length) return;

    const incoming = new Map(archNodes.map((n) => [n.id, 0]));
    edges.forEach((e) => {
      if (incoming.has(e.target)) incoming.set(e.target, (incoming.get(e.target) || 0) + 1);
    });

    const clients = archNodes.filter((n) => n.data?.archType === NODE_TYPES.CLIENT);
    const roots = clients.length
      ? clients
      : archNodes.filter((n) => (incoming.get(n.id) || 0) === 0);
    const startIds = (roots.length ? roots : [archNodes[0]]).map((n) => n.id);

    // Multi-hop BFS layers for step-by-step traffic flow animation
    const visitedNodes = new Set(startIds);
    const visitedEdges = new Set();
    const layers = [{ nodeIds: [...startIds], edgeIds: [] }];
    let frontier = [...startIds];

    while (frontier.length > 0 && layers.length < 12) {
      const nextNodes = [];
      const hopEdges = [];
      for (const srcId of frontier) {
        for (const e of edges) {
          if (e.source === srcId && !visitedEdges.has(e.id)) {
            visitedEdges.add(e.id);
            hopEdges.push(e.id);
            if (!visitedNodes.has(e.target)) {
              visitedNodes.add(e.target);
              nextNodes.push(e.target);
            }
          }
        }
      }
      if (!nextNodes.length && !hopEdges.length) break;
      layers.push({ nodeIds: nextNodes, edgeIds: hopEdges });
      frontier = nextNodes;
    }

    const unreachable = archNodes.filter((n) => !visitedNodes.has(n.id)).length;
    setHighlights([], []);
    const accumNodes = new Set();
    const accumEdges = new Set();

    layers.forEach((layer, idx) => {
      const timer = window.setTimeout(() => {
        layer.nodeIds.forEach((id) => accumNodes.add(id));
        layer.edgeIds.forEach((id) => accumEdges.add(id));
        setSimulationState(Array.from(accumNodes), Array.from(accumEdges));
        const names = layer.nodeIds
          .map((id) => nodes.find((n) => n.id === id)?.data?.label || id)
          .slice(0, 3)
          .join(", ");
        setSimStatus({
          active: true,
          text:
            idx === layers.length - 1
              ? `FLOW COMPLETE · ${accumNodes.size}/${archNodes.length} REACHED · ${unreachable} UNREACHABLE`
              : `HOP ${idx + 1}/${layers.length}: ${names || "ROUTING"}`
        });
      }, idx * 600);
      simTimersRef.current.push(timer);
    });

    const endTimer = window.setTimeout(() => {
      stopSimulation();
    }, layers.length * 600 + 3200);
    simTimersRef.current.push(endTimer);
  }, [simStatus, stopSimulation, nodes, edges, setHighlights, setSimulationState]);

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
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        selectAllNodes();
      } else if (e.key === "Escape") {
        stopSimulation();
        clearChaos();
        setContextMenu(null);
        setHighlights([], []);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        deleteSelected();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [undo, redo, duplicateSelected, selectAllNodes, stopSimulation, clearChaos, setHighlights, deleteSelected, saveBoard]);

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
      const routedEdges = normalizeEdgesForDirection(edges, dir);
      setGraph(laidOut, routedEdges);
      window.setTimeout(() => fitView({ padding: 0.22, duration: 380 }), 40);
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
      className="relative h-[100dvh] w-screen overflow-hidden bg-canvas"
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
        onPaneClick={() => {
          setContextMenu(null);
          setHighlights([], []);
          clearChaos();
        }}
        onPaneContextMenu={(e) => {
          e.preventDefault();
          const flowPos = screenToFlowPosition({ x: e.clientX, y: e.clientY });
          setContextMenu({ x: e.clientX, y: e.clientY, flowPos, node: null });
        }}
        onNodeContextMenu={(e, node) => {
          e.preventDefault();
          setContextMenu({ x: e.clientX, y: e.clientY, flowPos: node.position, node });
        }}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        nodesDraggable={canEdit}
        nodesConnectable={canEdit}
        elementsSelectable
        snapToGrid={snapEnabled}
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

      {/* Live Chaos Failure Blast-Radius Banner */}
      {chaosReport && (
        <div
          className={`atelier-panel fixed left-1/2 top-16 z-30 flex w-[calc(100vw-16px)] max-w-xl -translate-x-1/2 items-center gap-2.5 rounded-[2px] px-3 py-2 shadow-xl sm:top-20 sm:w-auto sm:gap-3 sm:px-4 sm:py-2.5 ${
            chaosReport.redundantPathDetected ? "border-sea/70" : "border-vermilion/80"
          }`}
        >
          <Zap
            className={`h-4 w-4 shrink-0 ${
              chaosReport.redundantPathDetected ? "text-sea" : "animate-pulse text-vermilion"
            }`}
          />
          <div className="min-w-0 font-mono text-[10px] leading-snug text-ink">
            <span
              className={`font-bold ${
                chaosReport.redundantPathDetected ? "text-sea" : "text-vermilion"
              }`}
            >
              CHAOS TEST · {chaosReport.outagePct}% IMPACT:
            </span>{" "}
            {chaosReport.verdict}
          </div>
          <button
            type="button"
            onClick={clearChaos}
            className="shrink-0 rounded-[2px] border border-[var(--border-strong)] px-2 py-0.5 font-mono text-[9px] font-semibold text-muted hover:text-ink"
          >
            CLEAR
          </button>
        </div>
      )}

      <MultiSelectBar />

      <CanvasContextMenu
        menu={contextMenu}
        canEdit={canEdit}
        onClose={() => setContextMenu(null)}
        onAddNodeAt={(archType, pos) => addNode(archType, pos)}
        onAutoLayout={handleAutoLayout}
        onFitView={() => fitView({ padding: 0.22, duration: 320 })}
        onChaosNode={(nodeId) => {
          stopSimulation();
          runChaosOnNode(nodeId);
        }}
        onWrapZone={() => wrapSelectedInZone("Private VPC Subnet")}
        onDuplicateNode={(nodeId) => duplicateNodeById(nodeId)}
        onDeleteNode={(nodeId) => deleteNodeById(nodeId)}
      />

      {/* Live Traffic Simulation Telemetry Banner */}
      {simStatus?.active && (
        <div className="atelier-panel fixed left-1/2 top-16 z-30 flex max-w-[calc(100vw-16px)] -translate-x-1/2 items-center gap-2 rounded-[2px] border-sea/70 px-3 py-2 font-mono text-[10px] font-semibold tracking-[0.1em] text-sea shadow-lg sm:top-20 sm:gap-2.5 sm:px-4 sm:text-[11px] sm:tracking-[0.12em]">
          <Activity className="h-3.5 w-3.5 shrink-0 animate-pulse text-vermilion" />
          <span className="truncate">{simStatus.text}</span>
          <button
            type="button"
            onClick={stopSimulation}
            className="ml-1 shrink-0 rounded-[2px] border border-[var(--border-strong)] px-1.5 py-0.5 text-[9px] text-muted hover:text-ink"
          >
            ESC
          </button>
        </div>
      )}

      {/* Effortless Blank-Canvas Quick-Start Guide */}
      {nodes.length === 0 && canEdit && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center p-4 sm:p-6">
          <div className="atelier-panel pointer-events-auto max-h-[calc(100dvh-140px)] w-full max-w-md overflow-y-auto rounded-[2px] p-4 text-center shadow-xl sm:p-6">
            <div className="font-mono text-[10px] font-semibold tracking-[0.22em] text-sea">
              EMPTY BLUEPRINT // QUICK START
            </div>
            <h2 className="mt-2 font-serif text-2xl text-ink">
              Start designing in one click
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">
              Generate an entire architecture from plain English, drop a Client node and use{" "}
              <span className="font-mono font-semibold text-sea">+ Connect Next</span>, or pick a
              template.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => onOpenGenerate?.()}
                className="flex flex-1 items-center justify-center gap-2 rounded-[2px] bg-vermilion px-4 py-2.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-white transition hover:opacity-90"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>GENERATE WITH AI</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddNodeCenter(NODE_TYPES.CLIENT)}
                className="flex flex-1 items-center justify-center gap-2 rounded-[2px] border border-sea/70 bg-sea/10 px-4 py-2.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-sea transition hover:bg-sea hover:text-white dark:hover:text-[#041319]"
              >
                <Globe className="h-3.5 w-3.5" />
                <span>ADD CLIENT NODE</span>
              </button>
            </div>
            <div className="mt-4 border-t border-[var(--border-hairline)] pt-3.5">
              <div className="mb-2 flex items-center justify-center gap-1.5 font-mono text-[9px] font-semibold tracking-[0.18em] text-muted">
                <Layers className="h-3 w-3 text-sea" />
                <span>OR LOAD A STARTER SYSTEM</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {STARTER_TEMPLATE_LIST.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      loadTemplate(tpl.id);
                      window.setTimeout(() => fitView({ padding: 0.22, duration: 380 }), 50);
                    }}
                    className="rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-left transition hover:border-sea"
                  >
                    <div className="truncate font-mono text-[9px] font-semibold uppercase tracking-wider text-sea">
                      {tpl.badge}
                    </div>
                    <div className="truncate text-[11px] font-semibold text-ink">{tpl.title}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <RoomChatDrawer onJumpToNode={handleJumpToNode} />

      <SelectionInspector hiddenByDrawer={snapshotsOpen || capacityOpen} />

      <CapacityEstimatorDrawer open={capacityOpen} onClose={() => setCapacityOpen(false)} />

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
        snapEnabled={snapEnabled}
        onToggleSnap={() => setSnapEnabled((v) => !v)}
        isSimulating={Boolean(simStatus?.active)}
        onToggleSimulate={handleToggleSimulate}
        capacityOpen={capacityOpen}
        onToggleCapacity={() => {
          useAIStore.getState().setSidebarOpen(false);
          setCapacityOpen((v) => !v);
        }}
        onClearCanvas={() => {
          stopSimulation();
          clearCanvas();
        }}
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
        onExportDockerCompose={() =>
          exportBoardDockerCompose(board?.title || "archboard", nodes, edges)
        }
        onExportTerraform={() =>
          exportBoardTerraform(board?.title || "archboard", nodes, edges)
        }
        onImportJson={handleImportJson}
      />

      {/* Bottom-Left Compact Telemetry Badge (Aligned strictly beneath w-60 left palette so it NEVER overlaps centered toolbar) */}
      <div className="pointer-events-none fixed bottom-3 left-3 z-20 hidden max-w-[240px] truncate rounded-[2px] border border-[var(--border-hairline)] bg-[var(--bg-glass)] px-2.5 py-1 font-mono text-[10px] font-medium tracking-[0.1em] text-ink backdrop-blur-sm xl:block">
        X:{cursorFlow.x} · Y:{cursorFlow.y} · v{board?.version || 1} ·{" "}
        <span className="font-semibold text-sea">LIVE ●</span>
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
