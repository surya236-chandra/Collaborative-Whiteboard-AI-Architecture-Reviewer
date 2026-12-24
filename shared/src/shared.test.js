import { describe, expect, it } from "vitest";
import {
  BoardUpdateSchema,
  LoginSchema,
  NODE_TYPES,
  STARTER_TEMPLATES,
  analyzeChaosFailure,
  analyzeGraph,
  canonicalizeGraphForHash,
  containsUnsafeMongoKeys,
  diffArchitectureGraphs,
  estimateArchitectureCapacity,
  exportGraphToDockerCompose,
  exportGraphToMermaid,
  exportGraphToTerraform,
  sortNodesZonesFirst
} from "./index.js";

describe("@archboard/shared deterministic linter & contracts", () => {
  it("TC-AI-01: flags direct client->DB, SPOF, no cache, cycle, and orphan nodes", () => {
    const nodes = [
      { id: "c1", type: "archNode", position: { x: 0, y: 0 }, data: { label: "Web", archType: NODE_TYPES.CLIENT } },
      { id: "s1", type: "archNode", position: { x: 100, y: 0 }, data: { label: "API A", archType: NODE_TYPES.SERVER } },
      { id: "s2", type: "archNode", position: { x: 200, y: 0 }, data: { label: "API B", archType: NODE_TYPES.SERVER } },
      { id: "db1", type: "archNode", position: { x: 300, y: 0 }, data: { label: "Postgres", archType: NODE_TYPES.DATABASE } },
      { id: "orph", type: "archNode", position: { x: 400, y: 0 }, data: { label: "Unused", archType: NODE_TYPES.SERVER } }
    ];
    const edges = [
      { id: "e1", source: "c1", target: "db1" },
      { id: "e2", source: "c1", target: "s1" },
      { id: "e3", source: "s1", target: "s2" },
      { id: "e4", source: "s2", target: "s1" },
      { id: "e5", source: "s1", target: "db1" }
    ];

    const result = analyzeGraph(nodes, edges);
    const ruleIds = result.findings.map((f) => f.ruleId);

    expect(ruleIds).toContain("RULE-01");
    expect(ruleIds).toContain("RULE-04");
    expect(ruleIds).toContain("RULE-06");
    expect(ruleIds).toContain("RULE-07");
    expect(result.deterministicScore).toBeLessThanOrEqual(65);
  });

  it("flawed-monolith template triggers RULE-01, RULE-02, RULE-04, RULE-07 immediately", () => {
    const tpl = STARTER_TEMPLATES["flawed-monolith"];
    const result = analyzeGraph(tpl.nodes, tpl.edges);
    const ruleIds = result.findings.map((f) => f.ruleId);

    expect(ruleIds).toContain("RULE-01");
    expect(ruleIds).toContain("RULE-02");
    expect(ruleIds).toContain("RULE-04");
    expect(ruleIds).toContain("RULE-07");
  });

  it("TC-AI-02 helper: canonicalizeGraphForHash is invariant to array order", () => {
    const tpl = STARTER_TEMPLATES["mern-ecommerce"];
    const h1 = canonicalizeGraphForHash({ nodes: tpl.nodes, edges: tpl.edges, focusMode: "general" });
    const h2 = canonicalizeGraphForHash({
      nodes: [...tpl.nodes].reverse(),
      edges: [...tpl.edges].reverse(),
      focusMode: "general"
    });
    expect(h1).toBe(h2);
  });

  it("TC-VAL-01 / TC-VAL-03 / TC-VAL-04: rejects NoSQL operators, >150 nodes, and invalid archType", () => {
    expect(containsUnsafeMongoKeys({ email: { $ne: "" } })).toBe(true);
    expect(LoginSchema.safeParse({ email: { $ne: "" }, password: "secret" }).success).toBe(false);

    const tooManyNodes = Array.from({ length: 151 }, (_, i) => ({
      id: `n_${i}`,
      type: "archNode",
      position: { x: i, y: 0 },
      data: { label: `Node ${i}`, archType: "server" }
    }));
    expect(
      BoardUpdateSchema.safeParse({ nodes: tooManyNodes, edges: [], expectedVersion: 1 }).success
    ).toBe(false);

    expect(
      BoardUpdateSchema.safeParse({
        nodes: [{ id: "n1", type: "archNode", position: { x: 0, y: 0 }, data: { label: "X", archType: "malicious_script" } }],
        edges: [],
        expectedVersion: 1
      }).success
    ).toBe(false);
  });

  it("sanitizes Mermaid export labels and sorts zones first (PIT-05)", () => {
    const nodes = [
      { id: "n1", type: "archNode", parentId: "z1", position: { x: 10, y: 10 }, data: { label: 'API "<script>"', archType: "server" } },
      { id: "z1", type: "cloudZone", position: { x: 0, y: 0 }, data: { label: "VPC;drop", archType: "zone" } }
    ];
    const sorted = sortNodesZonesFirst(nodes);
    expect(sorted[0].id).toBe("z1");

    const mmd = exportGraphToMermaid({ nodes: sorted, edges: [] });
    expect(mmd).toContain("flowchart LR");
    expect(mmd).not.toContain("<script>");
    expect(mmd).not.toContain(";drop");
  });

  it("exports runnable docker-compose.yml, starter Terraform HCL, and deterministic capacity estimates", () => {
    const tpl = STARTER_TEMPLATES["mern-ecommerce"];
    const compose = exportGraphToDockerCompose({ title: tpl.title, nodes: tpl.nodes, edges: tpl.edges });
    expect(compose).toContain("services:");
    expect(compose).toContain("redis:7-alpine");
    expect(compose).toContain("depends_on:");
    expect(compose).toContain("archboard_net:");

    const tf = exportGraphToTerraform({ title: tpl.title, nodes: tpl.nodes });
    expect(tf).toContain('resource "aws_vpc" "main"');
    expect(tf).toContain('resource "aws_elasticache_cluster"');

    const lowScale = estimateArchitectureCapacity({ nodes: tpl.nodes, edges: tpl.edges, dau: 1000 });
    const highScale = estimateArchitectureCapacity({ nodes: tpl.nodes, edges: tpl.edges, dau: 1000000 });
    expect(lowScale.fitsFreeTier).toBe(true);
    expect(highScale.peakRps).toBeGreaterThan(lowScale.peakRps);
    expect(highScale.totalManagedUsd).toBeGreaterThan(lowScale.totalManagedUsd);
    expect(highScale.p95LatencyMs).toBeGreaterThan(0);
  });

  it("computes deterministic Chaos blast-radius impact and visual snapshot graph diffs", () => {
    const tpl = STARTER_TEMPLATES["mern-ecommerce"];
    const hubNode = tpl.nodes.find((n) => n.data?.archType === NODE_TYPES.SERVER);
    const chaos = analyzeChaosFailure({
      nodes: tpl.nodes,
      edges: tpl.edges,
      killedNodeId: hubNode.id
    });
    expect(chaos.outagePct).toBeGreaterThan(20);
    expect(chaos.impactedNodeIds.length).toBeGreaterThan(0);

    const modifiedNodes = [
      ...tpl.nodes.slice(1),
      { id: "n_new_cdn", type: "archNode", position: { x: 0, y: 0 }, data: { label: "Edge CDN", archType: NODE_TYPES.LOAD_BALANCER } }
    ];
    const diff = diffArchitectureGraphs({
      baseNodes: tpl.nodes,
      baseEdges: tpl.edges,
      currentNodes: modifiedNodes,
      currentEdges: tpl.edges
    });
    expect(diff.hasChanges).toBe(true);
    expect(diff.addedNodes.some((n) => n.id === "n_new_cdn")).toBe(true);
    expect(diff.removedNodes).toHaveLength(1);
  });
});
