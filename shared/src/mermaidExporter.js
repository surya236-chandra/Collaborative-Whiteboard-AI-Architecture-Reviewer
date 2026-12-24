import { NODE_TYPES } from "./constants.js";

function sanitizeMermaidLabel(text = "") {
  return String(text)
    .replace(/["`;<>\\]/g, "")
    .replace(/\r?\n/g, " ")
    .trim() || "Component";
}

function sanitizeMermaidId(id = "") {
  const clean = String(id).replace(/[^a-zA-Z0-9_]/g, "_");
  return /^[a-zA-Z]/.test(clean) ? clean : `n_${clean}`;
}

export function exportGraphToMermaid({ nodes = [], edges = [], direction = "LR" } = {}) {
  const dir = direction === "TD" ? "TD" : "LR";
  const lines = [`flowchart ${dir}`];

  const zones = nodes.filter((n) => (n.data?.archType || n.type) === NODE_TYPES.ZONE);
  const nonZones = nodes.filter((n) => (n.data?.archType || n.type) !== NODE_TYPES.ZONE);

  const groupedIds = new Set();

  for (const zone of zones) {
    const zId = sanitizeMermaidId(zone.id);
    const zLabel = sanitizeMermaidLabel(zone.data?.label || "Cloud Zone");
    lines.push(`  subgraph ${zId}["${zLabel}"]`);
    const children = nonZones.filter((n) => n.parentId === zone.id);
    for (const child of children) {
      groupedIds.add(child.id);
      const cId = sanitizeMermaidId(child.id);
      const cLabel = sanitizeMermaidLabel(child.data?.label || child.id);
      const archType = sanitizeMermaidLabel(child.data?.archType || "server");
      lines.push(`    ${cId}["${cLabel} (${archType})"]`);
    }
    lines.push("  end");
  }

  for (const node of nonZones) {
    if (groupedIds.has(node.id)) continue;
    const nId = sanitizeMermaidId(node.id);
    const label = sanitizeMermaidLabel(node.data?.label || node.id);
    const archType = sanitizeMermaidLabel(node.data?.archType || "server");
    lines.push(`  ${nId}["${label} (${archType})"]`);
  }

  const nodeIds = new Set(nodes.map((n) => n.id));
  for (const edge of edges) {
    if (!nodeIds.has(edge.source) || !nodeIds.has(edge.target)) continue;
    const sId = sanitizeMermaidId(edge.source);
    const tId = sanitizeMermaidId(edge.target);
    const edgeLabel = sanitizeMermaidLabel(edge.label || "");
    if (edgeLabel && edgeLabel !== "Component") {
      lines.push(`  ${sId} -- "${edgeLabel}" --> ${tId}`);
    } else {
      lines.push(`  ${sId} --> ${tId}`);
    }
  }

  return lines.join("\n");
}
