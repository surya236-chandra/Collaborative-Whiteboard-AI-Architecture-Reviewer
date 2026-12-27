import { useState } from "react";
import { Loader2, Sparkles, Wand2, X } from "lucide-react";
import { api } from "../../services/api.js";
import { useBoardStore } from "../../store/useBoardStore.js";
import { computeAutoLayout, normalizeEdgesForDirection } from "../../utils/autoLayout.js";

const EXAMPLES = [
  "Design a scalable URL shortener for 10M daily active users with Redis caching and analytics queue",
  "Event-driven food delivery platform with live rider location WebSockets and order broker",
  "Multi-tenant SaaS RAG AI knowledge assistant with PDF ingestion pipeline and vector database"
];

export function GenerateDiagramModal({ open, onClose, onGenerated }) {
  const board = useBoardStore((s) => s.board);
  const setGraph = useBoardStore((s) => s.setGraph);

  const [prompt, setPrompt] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!open || !board) return null;

  async function handleGenerate(e) {
    e.preventDefault();
    const clean = prompt.trim();
    if (clean.length < 8) {
      setError("Describe the system in at least 8 characters.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const { data } = await api.post("/api/ai/generate", {
        roomId: board.roomId,
        prompt: clean
      });
      const laidOutNodes = computeAutoLayout(data.nodes || [], data.edges || [], "LR");
      const routedEdges = normalizeEdgesForDirection(data.edges || [], "LR");
      setGraph(laidOutNodes, routedEdges);
      onGenerated?.();
      setPrompt("");
      onClose();
    } catch (err) {
      setError(err.response?.data?.error?.message || "Failed to generate architecture diagram");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="atelier-panel max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-[2px] p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[var(--border-hairline)] pb-4">
          <div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.2em] text-sea">
              <Wand2 className="h-3.5 w-3.5" />
              <span>TEXT-TO-ARCHITECTURE // GEMINI 3.5</span>
            </div>
            <h2 className="mt-1 font-serif text-3xl text-ink">Describe → Draw</h2>
          </div>
          <button type="button" onClick={onClose} className="text-muted hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleGenerate} className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block font-mono text-[10px] font-semibold tracking-[0.18em] text-muted">
              SYSTEM DESIGN PROMPT
            </label>
            <textarea
              rows={3}
              required
              minLength={8}
              maxLength={500}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g. Design an event-driven ride-hailing backend with matching workers, Redis geo index, and Postgres..."
              className="w-full resize-none rounded-[2px] border border-[var(--border-strong)] bg-surface p-3 text-sm text-ink placeholder:text-muted/70 outline-none focus:border-sea"
            />
          </div>

          <div className="space-y-1.5">
            <div className="font-mono text-[10px] font-semibold tracking-[0.16em] text-muted">
              QUICK EXAMPLES
            </div>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLES.map((ex, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setPrompt(ex)}
                  className="rounded-[2px] border border-[var(--border-hairline)] bg-surface px-2.5 py-1 text-left text-[11px] text-muted transition hover:border-sea hover:text-ink"
                >
                  {ex.slice(0, 48)}...
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="border-l-2 border-vermilion bg-vermilion/10 px-3 py-2 font-mono text-xs text-vermilion">
              {error}
            </div>
          )}

          <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-center font-mono text-[10px] text-muted sm:text-left">
              AUTO-LAYOUT VIA DAGRE · UNDOABLE (CTRL+Z)
            </span>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-[2px] bg-vermilion px-5 py-2.5 font-mono text-[11px] font-semibold tracking-[0.18em] text-white transition hover:opacity-90 disabled:opacity-60 sm:w-auto"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>SYNTHESIZING...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>GENERATE CANVAS</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
