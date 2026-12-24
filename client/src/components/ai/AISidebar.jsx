import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Crosshair,
  History,
  Loader2,
  Sparkles,
  Wrench,
  X
} from "lucide-react";
import { FOCUS_MODES } from "@archboard/shared";
import { useAIStore } from "../../store/useAIStore.js";
import { useBoardStore } from "../../store/useBoardStore.js";
import { applySuggestedPatch } from "../../utils/patchApplier.js";
import { ReviewScoreCard } from "./ReviewScoreCard.jsx";
import { BoilerplateViewer } from "./BoilerplateViewer.jsx";

export function AISidebar({ onLocateElements, onAfterPatch }) {
  const board = useBoardStore((s) => s.board);
  const nodes = useBoardStore((s) => s.nodes);
  const edges = useBoardStore((s) => s.edges);
  const canEdit = useBoardStore((s) => s.canEdit());
  const setGraph = useBoardStore((s) => s.setGraph);
  const setHighlights = useBoardStore((s) => s.setHighlights);

  const sidebarOpen = useAIStore((s) => s.sidebarOpen);
  const setSidebarOpen = useAIStore((s) => s.setSidebarOpen);
  const focusMode = useAIStore((s) => s.focusMode);
  const setFocusMode = useAIStore((s) => s.setFocusMode);
  const customPrompt = useAIStore((s) => s.customPrompt);
  const setCustomPrompt = useAIStore((s) => s.setCustomPrompt);
  const isReviewing = useAIStore((s) => s.isReviewing);
  const activeReview = useAIStore((s) => s.activeReview);
  const reviewHistory = useAIStore((s) => s.reviewHistory);
  const scoreHistory = useAIStore((s) => s.scoreHistory);
  const appliedPatchIds = useAIStore((s) => s.appliedPatchIds);
  const error = useAIStore((s) => s.error);
  const runReview = useAIStore((s) => s.runReview);
  const setActiveReview = useAIStore((s) => s.setActiveReview);
  const markPatchApplied = useAIStore((s) => s.markPatchApplied);

  const [tab, setTab] = useState("review"); // review | history

  if (!sidebarOpen || !board) return null;

  async function handleRunReview() {
    await runReview({
      boardId: board.id,
      roomId: board.roomId,
      nodes,
      edges
    });
    setTab("review");
  }

  function handleApplyPatch(patch) {
    if (!canEdit) return;
    const { nodes: nextNodes, edges: nextEdges, addedNodeIds } = applySuggestedPatch(
      nodes,
      edges,
      patch
    );
    setGraph(nextNodes, nextEdges);
    markPatchApplied(patch.id);
    if (addedNodeIds.length) {
      setHighlights(addedNodeIds, []);
      onAfterPatch?.(addedNodeIds);
    }
  }

  return (
    <aside className="atelier-panel fixed bottom-3 right-3 top-20 z-30 flex w-[390px] max-w-[calc(100vw-24px)] flex-col rounded-[2px]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.16em] text-sea">
          <Sparkles className="h-4 w-4 text-vermilion" />
          <span>AI ARCHITECTURE REVIEWER</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab(tab === "review" ? "history" : "review")}
            title="Toggle Past Reviews History"
            className={`inline-flex items-center gap-1 rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-semibold ${
              tab === "history"
                ? "border-sea bg-sea/15 text-sea"
                : "border-[var(--border-strong)] text-muted hover:text-ink"
            }`}
          >
            <History className="h-3 w-3" />
            <span>{reviewHistory.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="text-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Controls Bar */}
      {canEdit && (
        <div className="space-y-2.5 border-b border-[var(--border-hairline)] p-3.5">
          <div className="grid grid-cols-4 gap-1">
            {FOCUS_MODES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setFocusMode(m)}
                className={`rounded-[2px] border py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider transition ${
                  focusMode === m
                    ? "border-sea bg-sea/15 text-ink"
                    : "border-[var(--border-hairline)] text-muted hover:border-[var(--border-strong)] hover:text-ink"
                }`}
              >
                {m === "boilerplate" ? "CODE" : m.slice(0, 5)}
              </button>
            ))}
          </div>

          <input
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            maxLength={500}
            placeholder="Optional focus (e.g. 'Optimize for 100k concurrent users')"
            className="w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 text-xs text-ink placeholder:text-muted/75 outline-none focus:border-sea"
          />

          <button
            type="button"
            onClick={handleRunReview}
            disabled={isReviewing}
            className="flex w-full items-center justify-center gap-2 rounded-[2px] bg-vermilion px-4 py-2.5 font-mono text-[11px] font-semibold tracking-[0.18em] text-white transition hover:opacity-90 disabled:opacity-60"
          >
            {isReviewing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>AUDITING ARCHITECTURE...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>RUN AI REVIEW</span>
              </>
            )}
          </button>
        </div>
      )}

      {error && (
        <div className="border-b border-vermilion/40 bg-vermilion/15 px-4 py-2.5 font-mono text-[11px] font-medium text-vermilion">
          {error}
        </div>
      )}

      {/* Body */}
      <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
        {tab === "history" ? (
          reviewHistory.length === 0 ? (
            <p className="py-10 text-center font-mono text-xs text-muted">
              No past reviews saved for this blueprint yet.
            </p>
          ) : (
            <div className="space-y-2">
              {reviewHistory.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveReview(item);
                    setTab("review");
                  }}
                  className={`w-full rounded-[2px] border p-3 text-left transition ${
                    activeReview?.id === item.id
                      ? "border-sea bg-sea/10"
                      : "border-[var(--border-hairline)] bg-surface hover:border-[var(--border-strong)]"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="font-bold text-ink">SCORE {item.score}/100</span>
                    <span className="uppercase text-sea">{item.focusMode}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-muted">{item.summary}</p>
                </button>
              ))}
            </div>
          )
        ) : !activeReview ? (
          <div className="py-12 text-center">
            <div className="font-serif text-2xl text-ink">Ready for Audit</div>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Click <strong>RUN AI REVIEW</strong> to analyze bottlenecks, security flaws, and
              receive 1-click canvas fix patches &amp; starter boilerplate.
            </p>
          </div>
        ) : (
          <>
            <ReviewScoreCard review={activeReview} scoreHistory={scoreHistory} />

            {/* Strengths */}
            {activeReview.strengths?.length > 0 && (
              <div>
                <div className="mb-1.5 font-mono text-[10px] font-semibold tracking-[0.18em] text-sea">
                  STRENGTHS
                </div>
                <ul className="space-y-1.5">
                  {activeReview.strengths.map((str, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-xs leading-relaxed text-ink"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sea" />
                      <span>{str}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 1-Click Suggested Fix Patches */}
            {activeReview.suggestedPatches?.length > 0 && (
              <div>
                <div className="mb-2 font-mono text-[10px] font-semibold tracking-[0.18em] text-vermilion">
                  1-CLICK ARCHITECTURE FIXES
                </div>
                <div className="space-y-2">
                  {activeReview.suggestedPatches.map((patch) => {
                    const applied = appliedPatchIds.includes(patch.id);
                    return (
                      <div
                        key={patch.id}
                        className="rounded-[2px] border border-sea/40 bg-surface p-3"
                      >
                        <div className="text-xs font-semibold text-ink">{patch.title}</div>
                        <p className="mt-1 text-[11px] leading-snug text-muted">
                          {patch.rationale}
                        </p>
                        {canEdit && (
                          <button
                            type="button"
                            disabled={applied}
                            onClick={() => handleApplyPatch(patch)}
                            className={`mt-2.5 inline-flex items-center gap-1.5 rounded-[2px] px-3 py-1.5 font-mono text-[10px] font-semibold tracking-wider transition ${
                              applied
                                ? "border border-sea/50 bg-sea/15 text-sea"
                                : "bg-sea text-white dark:text-[#041319] hover:opacity-90"
                            }`}
                          >
                            {applied ? (
                              <>
                                <Check className="h-3 w-3" />
                                <span>PATCH APPLIED</span>
                              </>
                            ) : (
                              <>
                                <Wrench className="h-3 w-3" />
                                <span>APPLY FIX TO CANVAS</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Issues List */}
            {activeReview.issues?.length > 0 && (
              <div>
                <div className="mb-2 font-mono text-[10px] font-semibold tracking-[0.18em] text-muted">
                  FINDINGS ({activeReview.issues.length})
                </div>
                <div className="space-y-2.5">
                  {activeReview.issues.map((issue) => {
                    const hasTargets =
                      (issue.affectedNodeIds?.length || 0) > 0 ||
                      (issue.affectedEdgeIds?.length || 0) > 0;
                    const borderCls =
                      issue.severity === "high"
                        ? "border-l-vermilion"
                        : issue.severity === "medium"
                          ? "border-l-amberwarm"
                          : "border-l-sea";

                    return (
                      <div
                        key={issue.id}
                        className={`rounded-[2px] border border-[var(--border-hairline)] border-l-2 ${borderCls} bg-surface p-3`}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-semibold">
                          <span
                            className={`uppercase ${
                              issue.severity === "high"
                                ? "text-vermilion"
                                : issue.severity === "medium"
                                  ? "text-amberwarm"
                                  : "text-sea"
                            }`}
                          >
                            {issue.severity} · {issue.category}
                          </span>
                          {hasTargets && (
                            <button
                              type="button"
                              onClick={() =>
                                onLocateElements(
                                  issue.affectedNodeIds || [],
                                  issue.affectedEdgeIds || []
                                )
                              }
                              className="inline-flex items-center gap-1 text-sea hover:underline"
                            >
                              <Crosshair className="h-3 w-3" />
                              <span>LOCATE</span>
                            </button>
                          )}
                        </div>
                        <div className="mt-1 text-xs font-semibold text-ink">{issue.title}</div>
                        <p className="mt-1 text-[11px] leading-snug text-muted">
                          {issue.description}
                        </p>
                        <p className="mt-1.5 border-t border-[var(--border-hairline)] pt-1.5 text-[11px] text-ink">
                          <strong className="font-mono text-[10px] text-sea">FIX:</strong>{" "}
                          {issue.recommendation}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Boilerplate Code */}
            <BoilerplateViewer boilerplateCode={activeReview.boilerplateCode} />
          </>
        )}
      </div>
    </aside>
  );
}
