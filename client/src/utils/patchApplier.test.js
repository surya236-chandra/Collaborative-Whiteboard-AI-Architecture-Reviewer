import { describe, expect, it } from "vitest";
import { STARTER_TEMPLATES } from "@archboard/shared";
import { applySuggestedPatch } from "./patchApplier.js";

describe("patchApplier (TC-SYNC-04)", () => {
  it("TC-SYNC-04: applies addNode, addEdge, and removeEdge cleanly without duplicate or dangling IDs", () => {
    const tpl = STARTER_TEMPLATES["flawed-monolith"];
    const patch = {
      id: "patch_gw",
      title: "Insert Secure API Gateway",
      rationale: "Removes direct browser-to-DB leak",
      operations: [
        {
          op: "addNode",
          tempId: "gw_temp",
          archType: "api_gateway",
          label: "Secure API Gateway",
          nearNodeId: "n_browser"
        },
        { op: "removeEdge", edgeId: "e_f2" },
        { op: "addEdge", source: "n_browser", target: "gw_temp", label: "HTTPS + JWT" },
        { op: "addEdge", source: "gw_temp", target: "n_db", label: "Authorized" },
        { op: "addEdge", source: "gw_temp", target: "NON_EXISTENT", label: "Ignored" }
      ]
    };

    const result = applySuggestedPatch(tpl.nodes, tpl.edges, patch);
    expect(result.nodes).toHaveLength(tpl.nodes.length + 1);
    expect(result.addedNodeIds).toHaveLength(1);
    expect(result.edges.some((e) => e.id === "e_f2")).toBe(false);
    expect(result.edges.some((e) => e.target === "NON_EXISTENT")).toBe(false);

    // Every edge must reference existing node IDs
    const idSet = new Set(result.nodes.map((n) => n.id));
    for (const edge of result.edges) {
      expect(idSet.has(edge.source)).toBe(true);
      expect(idSet.has(edge.target)).toBe(true);
    }
  });
});
