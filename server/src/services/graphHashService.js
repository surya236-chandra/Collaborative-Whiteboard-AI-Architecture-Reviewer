import crypto from "crypto";
import { canonicalizeGraphForHash } from "@archboard/shared";

export function computeGraphHash({ nodes = [], edges = [], focusMode = "general", customPrompt = "" }) {
  const canonical = canonicalizeGraphForHash({ nodes, edges, focusMode, customPrompt });
  return crypto.createHash("sha256").update(canonical).digest("hex");
}
