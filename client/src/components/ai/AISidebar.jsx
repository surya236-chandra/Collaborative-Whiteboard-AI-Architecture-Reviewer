import { useState } from "react";
import {
  Bot,
  Check,
  CheckCircle2,
  Crosshair,
  GraduationCap,
  History,
  Loader2,
  Send,
  Sparkles,
  Wrench,
  X
} from "lucide-react";
import { FOCUS_MODES } from "@archboard/shared";
import { api } from "../../services/api.js";
import { useAIStore } from "../../store/useAIStore.js";
import { useBoardStore } from "../../store/useBoardStore.js";
import { applySuggestedPatch } from "../../utils/patchApplier.js";
import { ReviewScoreCard } from "./ReviewScoreCard.jsx";
import { BoilerplateViewer } from "./BoilerplateViewer.jsx";

const COPILOT_STARTERS = [
  "Add a Redis caching layer and Load Balancer",
  "What is the biggest security risk on my canvas?",
  "How do I scale this to 100k concurrent users?"
];

function sanitizeNodesForApi(nodes) {
  return nodes.map((n) => ({
    id: n.id,
    type: n.type === "cloudZone" ? "cloudZone" : "archNode",
    position: {
      x: Math.round(n.position?.x || 0),
      y: Math.round(n.position?.y || 0)
    },
    ...(n.parentId ? { parentId: n.parentId, extent: "parent" } : {}),
    data: {
      label: n.data?.label || "",
      archType: n.data?.archType || "server",
      notes: n.data?.notes || "",
      tag: n.data?.tag || ""
    }
  }));
}

function sanitizeEdgesForApi(edges) {
  return edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    type: "flowEdge",
    label: e.label || "",
    animated: true
  }));
}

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

  const [tab, setTab] = useState("review"); // review | copilot | interview | history

  // AI Co-Pilot state
  const [copilotInput, setCopilotInput] = useState("");
  const [copilotBusy, setCopilotBusy] = useState(false);
  const [copilotErr, setCopilotErr] = useState("");
  const [copilotMessages, setCopilotMessages] = useState([]);

  // Mock System Design Interviewer state
  const [interviewLevel, setInterviewLevel] = useState("senior");
  const [interviewBusy, setInterviewBusy] = useState(false);
  const [interviewErr, setInterviewErr] = useState("");
  const [interviewSession, setInterviewSession] = useState(null);
  const [activeQIndex, setActiveQIndex] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [answerDraft, setAnswerDraft] = useState("");
  const [gradingBusy, setGradingBusy] = useState(false);
  const [gradesByQ, setGradesByQ] = useState({});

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
    if (!canEdit || !patch) return;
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

  async function handleAskCopilot(presetQuestion) {
    const q = String(presetQuestion ?? copilotInput).trim();
    if (q.length < 3 || copilotBusy) return;
    setCopilotInput("");
    setCopilotErr("");
    setCopilotMessages((prev) => [...prev, { role: "user", text: q }]);
    setCopilotBusy(true);
    try {
      const { data } = await api.post("/api/ai/copilot", {
        boardId: board.id,
        nodes: sanitizeNodesForApi(nodes),
        edges: sanitizeEdgesForApi(edges),
        question: q
      });
      setCopilotMessages((prev) => [
        ...prev,
        {
          role: "ai",
          provider: data.provider,
          text: data.answer,
          referencedNodeIds: data.referencedNodeIds || [],
          suggestedPatch: data.suggestedPatch || null
        }
      ]);
    } catch (err) {
      setCopilotErr(err.response?.data?.error?.message || "Co-Pilot request failed");
    } finally {
      setCopilotBusy(false);
    }
  }

  async function handleStartInterview() {
    setInterviewBusy(true);
    setInterviewErr("");
    setGradesByQ({});
    setActiveQIndex(0);
    setShowHint(false);
    setAnswerDraft("");
    try {
      const { data } = await api.post("/api/ai/interview/start", {
        boardId: board.id,
        nodes: sanitizeNodesForApi(nodes),
        edges: sanitizeEdgesForApi(edges),
        level: interviewLevel
      });
      setInterviewSession(data);
    } catch (err) {
      setInterviewErr(err.response?.data?.error?.message || "Could not start mock interview");
    } finally {
      setInterviewBusy(false);
    }
  }

  async function handleGradeAnswer() {
    const activeQ = interviewSession?.questions?.[activeQIndex];
    if (!activeQ || answerDraft.trim().length < 5 || gradingBusy) return;
    setGradingBusy(true);
    setInterviewErr("");
    try {
      const { data } = await api.post("/api/ai/interview/grade", {
        boardId: board.id,
        nodes: sanitizeNodesForApi(nodes),
        edges: sanitizeEdgesForApi(edges),
        question: activeQ.question,
        answer: answerDraft.trim()
      });
      setGradesByQ((prev) => ({ ...prev, [activeQ.id]: data }));
    } catch (err) {
      setInterviewErr(err.response?.data?.error?.message || "Grading failed");
    } finally {
      setGradingBusy(false);
    }
  }

  const activeQuestion = interviewSession?.questions?.[activeQIndex];
  const activeGrade = activeQuestion ? gradesByQ[activeQuestion.id] : null;

  return (
    <aside className="atelier-panel fixed bottom-16 right-2 top-16 z-40 flex w-[calc(100vw-16px)] max-w-[410px] flex-col rounded-[2px] sm:bottom-3 sm:right-3 sm:top-20 sm:z-30 sm:w-[410px]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-hairline)] px-4 py-3">
        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.15em] text-sea">
          <Sparkles className="h-4 w-4 text-vermilion" />
          <span>ARCHBOARD AI STUDIO</span>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="text-muted hover:text-ink"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Mode Tabs: AUDIT | CO-PILOT | INTERVIEW | HISTORY */}
      <div className="grid grid-cols-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/50 font-mono text-[10px] font-semibold tracking-wider">
        {[
          { id: "review", label: "AUDIT", icon: Sparkles },
          { id: "copilot", label: "CO-PILOT", icon: Bot },
          { id: "interview", label: "MOCK", icon: GraduationCap },
          { id: "history", label: `LOG (${reviewHistory.length})`, icon: History }
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center gap-1 border-b-2 py-2.5 transition ${
                active
                  ? "border-sea bg-sea/10 text-sea"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              <Icon className="h-3 w-3" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== AUDIT TAB ==================== */}
      {tab === "review" && (
        <>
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

          <div className="flex-1 space-y-4 overflow-y-auto p-3.5">
            {!activeReview ? (
              <div className="py-10 text-center">
                <div className="font-serif text-2xl text-ink">Ready for Audit</div>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  Click <strong>RUN AI REVIEW</strong> for grounded Gemini 3.5 analysis, or switch
                  to <strong>CO-PILOT</strong> to chat with your canvas &amp; <strong>MOCK</strong>{" "}
                  for a live system design interview.
                </p>
              </div>
            ) : (
              <>
                <ReviewScoreCard review={activeReview} scoreHistory={scoreHistory} />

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

                <BoilerplateViewer boilerplateCode={activeReview.boilerplateCode} />
              </>
            )}
          </div>
        </>
      )}

      {/* ==================== AI CO-PILOT TAB ==================== */}
      {tab === "copilot" && (
        <div className="flex flex-1 flex-col overflow-hidden">
          {copilotErr && (
            <div className="border-b border-vermilion/40 bg-vermilion/15 px-3.5 py-2 font-mono text-[10px] text-vermilion">
              {copilotErr}
            </div>
          )}

          <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
            {copilotMessages.length === 0 ? (
              <div className="space-y-3 py-4">
                <div className="text-center">
                  <div className="font-serif text-2xl text-ink">Canvas-Aware AI Co-Pilot</div>
                  <p className="mt-1 text-xs text-muted">
                    Ask anything about your live diagram or instruct Gemini 3.5 to add/connect
                    components with 1-click patches.
                  </p>
                </div>
                <div className="space-y-1.5 pt-2">
                  {COPILOT_STARTERS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => handleAskCopilot(prompt)}
                      className="block w-full rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 text-left text-xs text-ink transition hover:border-sea hover:text-sea"
                    >
                      “{prompt}”
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              copilotMessages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-[2px] border p-3 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "ml-6 border-sea/40 bg-sea/10 text-ink"
                      : "mr-3 border-[var(--border-strong)] bg-surface text-ink"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between font-mono text-[9px] font-semibold uppercase tracking-wider text-muted">
                    <span>{m.role === "user" ? "YOU" : `CO-PILOT · ${m.provider || "AI"}`}</span>
                    {m.referencedNodeIds?.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onLocateElements(m.referencedNodeIds, [])}
                        className="inline-flex items-center gap-1 text-sea hover:underline"
                      >
                        <Crosshair className="h-2.5 w-2.5" />
                        <span>LOCATE ({m.referencedNodeIds.length})</span>
                      </button>
                    )}
                  </div>
                  <p className="whitespace-pre-line">{m.text}</p>

                  {m.suggestedPatch && canEdit && (
                    <div className="mt-2.5 border-t border-[var(--border-hairline)] pt-2">
                      <div className="font-mono text-[10px] font-semibold text-sea">
                        {m.suggestedPatch.title}
                      </div>
                      <button
                        type="button"
                        disabled={appliedPatchIds.includes(m.suggestedPatch.id)}
                        onClick={() => handleApplyPatch(m.suggestedPatch)}
                        className={`mt-1.5 inline-flex items-center gap-1.5 rounded-[2px] px-2.5 py-1 font-mono text-[10px] font-semibold transition ${
                          appliedPatchIds.includes(m.suggestedPatch.id)
                            ? "border border-sea/50 bg-sea/15 text-sea"
                            : "bg-sea text-white dark:text-[#041319]"
                        }`}
                      >
                        {appliedPatchIds.includes(m.suggestedPatch.id) ? (
                          <>
                            <Check className="h-3 w-3" />
                            <span>APPLIED TO CANVAS</span>
                          </>
                        ) : (
                          <>
                            <Wrench className="h-3 w-3" />
                            <span>APPLY TO CANVAS</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
            {copilotBusy && (
              <div className="flex items-center gap-2 font-mono text-[10px] text-sea">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>GEMINI CO-PILOT THINKING...</span>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAskCopilot();
            }}
            className="flex gap-2 border-t border-[var(--border-hairline)] p-3"
          >
            <input
              value={copilotInput}
              onChange={(e) => setCopilotInput(e.target.value)}
              placeholder="Ask Co-Pilot or request a diagram edit..."
              maxLength={600}
              className="flex-1 rounded-[2px] border border-[var(--border-strong)] bg-surface px-3 py-2 text-xs text-ink outline-none focus:border-sea"
            />
            <button
              type="submit"
              disabled={copilotBusy || copilotInput.trim().length < 3}
              className="inline-flex items-center justify-center rounded-[2px] bg-vermilion px-3 py-2 text-white transition hover:opacity-90 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* ==================== MOCK SYSTEM DESIGN INTERVIEW TAB ==================== */}
      {tab === "interview" && (
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="space-y-2.5 border-b border-[var(--border-hairline)] p-3.5">
            <div className="grid grid-cols-3 gap-1">
              {["mid", "senior", "staff"].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setInterviewLevel(lvl)}
                  className={`rounded-[2px] border py-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                    interviewLevel === lvl
                      ? "border-sea bg-sea/15 text-sea"
                      : "border-[var(--border-hairline)] text-muted hover:text-ink"
                  }`}
                >
                  {lvl} BAR
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={interviewBusy}
              onClick={handleStartInterview}
              className="flex w-full items-center justify-center gap-2 rounded-[2px] bg-sea px-4 py-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-white dark:text-[#041319] disabled:opacity-60"
            >
              {interviewBusy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>GENERATING QUESTIONS...</span>
                </>
              ) : (
                <>
                  <GraduationCap className="h-3.5 w-3.5" />
                  <span>{interviewSession ? "NEW MOCK INTERVIEW" : "START MOCK INTERVIEW"}</span>
                </>
              )}
            </button>
          </div>

          {interviewErr && (
            <div className="border-b border-vermilion/40 bg-vermilion/15 px-3.5 py-2 font-mono text-[10px] text-vermilion">
              {interviewErr}
            </div>
          )}

          <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
            {!interviewSession ? (
              <div className="py-8 text-center">
                <div className="font-serif text-2xl text-ink">FAANG Mock Deep-Dive</div>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  Gemini 3.5 inspects your drawn diagram, asks 3 real system design follow-ups
                  targeting your components, and grades your answers with a Hire Signal.
                </p>
              </div>
            ) : (
              <>
                <p className="font-mono text-[10px] leading-relaxed text-muted">
                  {interviewSession.intro}
                </p>

                {/* Question Switcher */}
                <div className="flex gap-1.5">
                  {interviewSession.questions.map((q, idx) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        setActiveQIndex(idx);
                        setShowHint(false);
                        setAnswerDraft("");
                      }}
                      className={`flex-1 rounded-[2px] border py-1.5 font-mono text-[10px] font-semibold ${
                        activeQIndex === idx
                          ? "border-sea bg-sea/15 text-sea"
                          : gradesByQ[q.id]
                            ? "border-sea/40 bg-surface text-ink"
                            : "border-[var(--border-hairline)] text-muted"
                      }`}
                    >
                      Q{idx + 1} {gradesByQ[q.id] ? `· ${gradesByQ[q.id].score}` : ""}
                    </button>
                  ))}
                </div>

                {activeQuestion && (
                  <div className="space-y-3 rounded-[2px] border border-[var(--border-strong)] bg-surface p-3.5">
                    <div className="flex items-center justify-between font-mono text-[10px] font-semibold">
                      <span className="uppercase text-vermilion">{activeQuestion.topic}</span>
                      {activeQuestion.targetNodeIds?.length > 0 && (
                        <button
                          type="button"
                          onClick={() => onLocateElements(activeQuestion.targetNodeIds, [])}
                          className="inline-flex items-center gap-1 text-sea hover:underline"
                        >
                          <Crosshair className="h-3 w-3" />
                          <span>LOCATE</span>
                        </button>
                      )}
                    </div>
                    <p className="text-xs font-semibold leading-relaxed text-ink">
                      {activeQuestion.question}
                    </p>

                    <button
                      type="button"
                      onClick={() => setShowHint((v) => !v)}
                      className="font-mono text-[10px] font-semibold text-sea hover:underline"
                    >
                      {showHint ? "HIDE HINT" : "SHOW INTERVIEWER HINT"}
                    </button>
                    {showHint && (
                      <div className="rounded-[2px] border-l-2 border-sea bg-canvas px-2.5 py-2 text-[11px] text-muted">
                        {activeQuestion.hint}
                      </div>
                    )}

                    <textarea
                      rows={4}
                      value={answerDraft}
                      onChange={(e) => setAnswerDraft(e.target.value)}
                      placeholder="Explain your architecture trade-offs, failure handling, caching, or scaling plan..."
                      className="w-full resize-none rounded-[2px] border border-[var(--border-strong)] bg-canvas p-2.5 text-xs text-ink outline-none focus:border-sea"
                    />
                    <button
                      type="button"
                      disabled={gradingBusy || answerDraft.trim().length < 5}
                      onClick={handleGradeAnswer}
                      className="flex w-full items-center justify-center gap-2 rounded-[2px] bg-vermilion py-2 font-mono text-[10px] font-semibold tracking-[0.16em] text-white disabled:opacity-50"
                    >
                      {gradingBusy ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>GRADING RUBRIC...</span>
                        </>
                      ) : (
                        <span>GRADE MY ANSWER</span>
                      )}
                    </button>
                  </div>
                )}

                {activeGrade && (
                  <div className="space-y-2.5 rounded-[2px] border border-sea/60 bg-surface p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="rounded-[2px] bg-sea/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-sea">
                        {activeGrade.signal}
                      </span>
                      <span className="font-mono text-sm font-bold text-ink">
                        {activeGrade.score}/100
                      </span>
                    </div>
                    {activeGrade.strengths?.length > 0 && (
                      <div className="space-y-1 text-[11px] text-ink">
                        <div className="font-mono text-[9px] font-semibold text-sea">NAILED:</div>
                        {activeGrade.strengths.map((s, i) => (
                          <div key={i}>• {s}</div>
                        ))}
                      </div>
                    )}
                    {activeGrade.gaps?.length > 0 && (
                      <div className="space-y-1 text-[11px] text-muted">
                        <div className="font-mono text-[9px] font-semibold text-vermilion">
                          TO IMPROVE:
                        </div>
                        {activeGrade.gaps.map((g, i) => (
                          <div key={i}>• {g}</div>
                        ))}
                      </div>
                    )}
                    <div className="border-t border-[var(--border-hairline)] pt-2 text-[11px] leading-relaxed text-ink">
                      <div className="mb-1 font-mono text-[9px] font-semibold text-sea">
                        STAFF-LEVEL MODEL ANSWER:
                      </div>
                      {activeGrade.modelAnswer}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ==================== HISTORY TAB ==================== */}
      {tab === "history" && (
        <div className="flex-1 space-y-2 overflow-y-auto p-3.5">
          {reviewHistory.length === 0 ? (
            <p className="py-10 text-center font-mono text-xs text-muted">
              No past reviews saved for this blueprint yet.
            </p>
          ) : (
            reviewHistory.map((item) => (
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
            ))
          )}
        </div>
      )}
    </aside>
  );
}
