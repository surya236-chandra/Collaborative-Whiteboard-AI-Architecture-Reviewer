import { beforeEach, describe, expect, it } from "vitest";
import { LIMITS, NODE_TYPES } from "@archboard/shared";
import { useBoardStore } from "./useBoardStore.js";

describe("useBoardStore Phase 2 Undo/Redo & Static Linter (TC-SYNC-03)", () => {
  beforeEach(() => {
    useBoardStore.getState().loadBoard({
      id: "b1",
      roomId: "room_test_1",
      title: "Test Blueprint",
      role: "owner",
      version: 1,
      nodes: [],
      edges: []
    });
  });

  it("TC-SYNC-03: adds nodes, updates labels, undoes and redoes cleanly with 40-step cap", () => {
    const store = useBoardStore.getState();
    const n1 = store.addNode(NODE_TYPES.CLIENT, { x: 100, y: 100 });
    expect(useBoardStore.getState().nodes).toHaveLength(1);

    useBoardStore.getState().updateNodeData(n1.id, { label: "Web Portal" });
    expect(useBoardStore.getState().nodes[0].data.label).toBe("Web Portal");

    useBoardStore.getState().undo();
    expect(useBoardStore.getState().nodes[0].data.label).toBe("Client / Browser");

    useBoardStore.getState().undo();
    expect(useBoardStore.getState().nodes).toHaveLength(0);

    useBoardStore.getState().redo();
    expect(useBoardStore.getState().nodes).toHaveLength(1);

    useBoardStore.getState().redo();
    expect(useBoardStore.getState().nodes[0].data.label).toBe("Web Portal");

    // Verify history stack cap at LIMITS.MAX_UNDO_HISTORY (40)
    for (let i = 0; i < 45; i++) {
      useBoardStore.getState().updateNodeData(n1.id, { label: `Rev ${i}` });
    }
    expect(useBoardStore.getState().past.length).toBeLessThanOrEqual(LIMITS.MAX_UNDO_HISTORY);
  });

  it("blocks mutations when role is viewer", () => {
    useBoardStore.getState().loadBoard({
      id: "b2",
      roomId: "room_view",
      title: "Read Only",
      role: "viewer",
      version: 1,
      nodes: [],
      edges: []
    });
    const added = useBoardStore.getState().addNode(NODE_TYPES.SERVER, { x: 0, y: 0 });
    expect(added).toBeNull();
    expect(useBoardStore.getState().nodes).toHaveLength(0);
  });

  it("supports 1-click addConnectedNode, reverseEdge, duplicateNodeById, and undoable clearCanvas", () => {
    const c1 = useBoardStore.getState().addNode(NODE_TYPES.CLIENT, { x: 80, y: 120 });
    const gw = useBoardStore
      .getState()
      .addConnectedNode(c1.id, NODE_TYPES.API_GATEWAY, "HTTPS + JWT");
    expect(useBoardStore.getState().nodes).toHaveLength(2);
    expect(useBoardStore.getState().edges).toHaveLength(1);
    expect(useBoardStore.getState().edges[0].label).toBe("HTTPS + JWT");

    const edgeId = useBoardStore.getState().edges[0].id;
    useBoardStore.getState().reverseEdge(edgeId);
    expect(useBoardStore.getState().edges[0].source).toBe(gw.id);
    expect(useBoardStore.getState().edges[0].target).toBe(c1.id);

    useBoardStore.getState().duplicateNodeById(gw.id);
    expect(useBoardStore.getState().nodes).toHaveLength(3);

    useBoardStore.getState().clearCanvas();
    expect(useBoardStore.getState().nodes).toHaveLength(0);
    expect(useBoardStore.getState().edges).toHaveLength(0);

    // Clear canvas is 100% undoable
    useBoardStore.getState().undo();
    expect(useBoardStore.getState().nodes).toHaveLength(3);
  });
});
