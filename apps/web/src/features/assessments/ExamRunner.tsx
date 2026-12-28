import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { AssessmentAttemptDto, AssessmentResultDto } from "@MedPrep/api-contracts";
import { apiClient } from "../../shared/api/client";
import {
  Clock,
  CheckCircle2,
  XCircle,
  Flag,
  ChevronLeft,
  ChevronRight,
  Send,
  AlertCircle,
  Save,
  Award,
  RotateCcw,
  BarChart3,
} from "lucide-react";

interface ExamRunnerProps {
  initialAttempt: AssessmentAttemptDto;
  onExit: (result?: AssessmentResultDto, goToAnalytics?: boolean) => void;
}

export const ExamRunner: React.FC<ExamRunnerProps> = ({ initialAttempt, onExit }) => {
  const queryClient = useQueryClient();
  const isNeet = initialAttempt.examTrack === "NEET_UG";
  const questions = initialAttempt.questions;

  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>(() => {
    const map: Record<string, string[]> = {};
    if (initialAttempt.savedAnswers) {
      for (const [qId, val] of Object.entries(initialAttempt.savedAnswers)) {
        map[qId] = val.selectedOptionIds;
      }
    }
    return map;
  });
  const [markedReview, setMarkedReview] = useState<Record<string, boolean>>(() => {
    const map: Record<string, boolean> = {};
    if (initialAttempt.savedAnswers) {
      for (const [qId, val] of Object.entries(initialAttempt.savedAnswers)) {
        if (val.isMarkedForReview) {
          map[qId] = true;
        }
      }
    }
    return map;
  });
  const [visited, setVisited] = useState<Record<string, boolean>>(() => {
    const firstId = questions[0]?.questionVersionId;
    return firstId ? { [firstId]: true } : {};
  });

  const [saveState, setSaveState] = useState<"IDLE" | "SAVING" | "SAVED" | "OFFLINE">("IDLE");
  const pendingQueueRef = useRef<
    Record<
      string,
      {
        questionVersionId: string;
        selectedOptionIds: string[];
        isMarkedForReview: boolean;
      }
    >
  >({});
  const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<AssessmentResultDto | null>(null);

  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    const diff = Math.floor(
      (new Date(initialAttempt.serverDeadlineAt).getTime() - Date.now()) / 1000,
    );
    return Math.max(0, diff);
  });

  const currentQuestion = questions[currentIdx];

  const flushPendingAnswers = useCallback(async () => {
    const queued = Object.values(pendingQueueRef.current);
    if (queued.length === 0) return;
    setSaveState("SAVING");
    for (const item of queued) {
      try {
        await apiClient.autosaveAnswer(initialAttempt.attemptId, item);
        delete pendingQueueRef.current[item.questionVersionId];
      } catch {
        setSaveState("OFFLINE");
        return;
      }
    }
    setSaveState("SAVED");
  }, [initialAttempt.attemptId]);

  useEffect(() => {
    const onOnline = () => {
      flushPendingAnswers();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [flushPendingAnswers]);

  const handleSubmit = useCallback(async () => {
    if (isSubmitting || result) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      await flushPendingAnswers();
      const scored = await apiClient.submitAttempt(initialAttempt.attemptId);
      setResult(scored);
      setShowConfirmSubmit(false);
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
    } catch (err: unknown) {
      setSubmitError(err instanceof Error ? err.message : "Failed to submit assessment.");
    } finally {
      setIsSubmitting(false);
    }
  }, [initialAttempt.attemptId, isSubmitting, result, queryClient, flushPendingAnswers]);

  useEffect(() => {
    if (result) return;
    const interval = setInterval(() => {
      const diff = Math.floor(
        (new Date(initialAttempt.serverDeadlineAt).getTime() - Date.now()) / 1000,
      );
      const clamped = Math.max(0, diff);
      setSecondsLeft(clamped);
      if (clamped === 0) {
        clearInterval(interval);
        handleSubmit();
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [initialAttempt.serverDeadlineAt, result, handleSubmit]);

  const navigateTo = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= questions.length) return;
      setCurrentIdx(idx);
      const qId = questions[idx].questionVersionId;
      setVisited((prev) => ({ ...prev, [qId]: true }));
    },
    [questions],
  );

  const persistAnswer = useCallback(
    async (questionVersionId: string, selectedOptionIds: string[], isMarkedForReview: boolean) => {
      const payload = { questionVersionId, selectedOptionIds, isMarkedForReview };
      setSaveState("SAVING");
      try {
        await apiClient.autosaveAnswer(initialAttempt.attemptId, payload);
        delete pendingQueueRef.current[questionVersionId];
        setSaveState("SAVED");
      } catch {
        pendingQueueRef.current[questionVersionId] = payload;
        setSaveState("OFFLINE");
      }
    },
    [initialAttempt.attemptId],
  );

  const selectOption = useCallback(
    (optionId: string) => {
      if (!currentQuestion || result) return;
      const qId = currentQuestion.questionVersionId;
      const nextSelected = [optionId];
      setAnswers((prev) => ({ ...prev, [qId]: nextSelected }));
      persistAnswer(qId, nextSelected, Boolean(markedReview[qId]));
    },
    [currentQuestion, result, markedReview, persistAnswer],
  );

  useEffect(() => {
    if (result || showConfirmSubmit) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (e.key === "ArrowLeft") {
        navigateTo(currentIdx - 1);
      } else if (e.key === "ArrowRight") {
        navigateTo(currentIdx + 1);
      } else if (currentQuestion) {
        const keyMap: Record<string, number> = {
          "1": 0,
          a: 0,
          A: 0,
          "2": 1,
          b: 1,
          B: 1,
          "3": 2,
          c: 2,
          C: 2,
          "4": 3,
          d: 3,
          D: 3,
          "5": 4,
          e: 4,
          E: 4,
        };
        const optIdx = keyMap[e.key];
        if (optIdx !== undefined && currentQuestion.options[optIdx]) {
          selectOption(currentQuestion.options[optIdx].id);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [result, showConfirmSubmit, currentIdx, currentQuestion, selectOption, navigateTo]);

  const clearResponse = () => {
    if (!currentQuestion || result) return;
    const qId = currentQuestion.questionVersionId;
    setAnswers((prev) => {
      const copy = { ...prev };
      delete copy[qId];
      return copy;
    });
    persistAnswer(qId, [], Boolean(markedReview[qId]));
  };

  const toggleReviewFlag = () => {
    if (!currentQuestion || result) return;
    const qId = currentQuestion.questionVersionId;
    const nextFlag = !markedReview[qId];
    setMarkedReview((prev) => ({ ...prev, [qId]: nextFlag }));
    persistAnswer(qId, answers[qId] || [], nextFlag);
  };

  const stats = useMemo(() => {
    let answeredCount = 0;
    let markedCount = 0;
    for (const q of questions) {
      if ((answers[q.questionVersionId]?.length || 0) > 0) answeredCount++;
      if (markedReview[q.questionVersionId]) markedCount++;
    }
    return {
      answeredCount,
      markedCount,
      unansweredCount: questions.length - answeredCount,
    };
  }, [questions, answers, markedReview]);

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  };

  // -------------------------
  // RESULT & SOLUTION REVIEW
  // -------------------------
  if (result) {
    return (
      <div className="space-y-6">
        {/* Top Score Summary Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black mb-2 ${
                  isNeet ? "bg-emerald-100 text-emerald-800" : "bg-blue-100 text-blue-800"
                }`}
              >
                <Award className="h-3.5 w-3.5" />
                Evaluation Completed &bull; {result.scoringPolicyVersion}
              </span>
              <h1 className="text-2xl font-black text-slate-900">{result.title}</h1>
              <p className="text-xs text-slate-500 mt-1">
                Submitted at {new Date(result.submittedAt).toLocaleString()}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onExit(result, true)}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white transition-colors ${
                  isNeet ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                <BarChart3 className="h-4 w-4" />
                View Analytical Report
              </button>
              <button
                type="button"
                onClick={() => onExit(result)}
                className="px-5 py-2.5 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
              >
                Back to Assessments
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-6">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-[11px] font-bold uppercase text-slate-400">Raw Score</div>
              <div className="text-2xl font-black text-slate-900 mt-1">
                {result.rawScore}{" "}
                <span className="text-xs text-slate-500 font-semibold">
                  / {result.maxPossibleScore}
                </span>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-center">
              <div className="text-[11px] font-bold uppercase text-emerald-700">Correct</div>
              <div className="text-2xl font-black text-emerald-800 mt-1">{result.correctCount}</div>
            </div>
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-center">
              <div className="text-[11px] font-bold uppercase text-red-700">Incorrect</div>
              <div className="text-2xl font-black text-red-800 mt-1">{result.incorrectCount}</div>
            </div>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
              <div className="text-[11px] font-bold uppercase text-slate-500">Unanswered</div>
              <div className="text-2xl font-black text-slate-700 mt-1">
                {result.unansweredCount}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-center">
              <div className="text-[11px] font-bold uppercase text-blue-700">Accuracy</div>
              <div className="text-2xl font-black text-blue-900 mt-1">
                {result.accuracyPercentage}%
              </div>
            </div>
          </div>

          {/* Section Breakdown */}
          <div className="mt-6">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
              Section-Wise Score Breakdown
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {Object.values(result.sectionBreakdown).map((sec) => (
                <div
                  key={sec.sectionCode}
                  className="p-3.5 rounded-xl border border-slate-200 bg-white text-xs"
                >
                  <div className="font-black text-slate-900">{sec.sectionCode}</div>
                  <div className="text-base font-black text-emerald-700 mt-1">
                    {sec.score} <span className="text-[11px] text-slate-400">/ {sec.maxScore}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {sec.correctCount}✓ &bull; {sec.incorrectCount}✗ &bull; {sec.unansweredCount}—
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Question-by-Question Solution Review */}
        <div className="space-y-4">
          <h2 className="text-lg font-black text-slate-900">Detailed Solution Review</h2>
          {result.solutions.map((sol) => (
            <div
              key={sol.questionVersionId}
              className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white text-xs font-black">
                    Q{sol.questionNumber}
                  </span>
                  <span className="text-xs font-bold text-slate-500">{sol.sectionCode}</span>
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                    sol.isUnanswered
                      ? "bg-slate-100 text-slate-600 border-slate-200"
                      : sol.isCorrect
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : "bg-red-50 text-red-800 border-red-200"
                  }`}
                >
                  {sol.isUnanswered ? (
                    "Unanswered (0)"
                  ) : sol.isCorrect ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Correct (+{sol.marksAwarded})
                    </>
                  ) : (
                    <>
                      <XCircle className="h-3.5 w-3.5" /> Incorrect ({sol.marksAwarded})
                    </>
                  )}
                </span>
              </div>

              <p className="text-sm font-bold text-slate-900 leading-relaxed">{sol.stem}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {sol.options.map((opt) => {
                  const isCorrectOpt = sol.correctOptionIds.includes(opt.id);
                  const isSelectedOpt = sol.selectedOptionIds.includes(opt.id);

                  let cardClass = "bg-slate-50 border-slate-200 text-slate-700";
                  if (isCorrectOpt) {
                    cardClass = "bg-emerald-50 border-emerald-400 text-emerald-950 font-semibold";
                  } else if (isSelectedOpt && !isCorrectOpt) {
                    cardClass = "bg-red-50 border-red-400 text-red-900";
                  }

                  return (
                    <div
                      key={opt.id}
                      className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${cardClass}`}
                    >
                      <span>
                        <strong className="mr-1.5">{opt.optionKey}.</strong>
                        {opt.text}
                      </span>
                      {isCorrectOpt && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      )}
                      {isSelectedOpt && !isCorrectOpt && (
                        <XCircle className="h-4 w-4 text-red-600 shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-slate-800 leading-relaxed">
                <strong className="text-blue-900 block mb-1">Academic Explanation:</strong>
                {sol.explanation}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // -------------------------
  // ACTIVE EXAM RUNNER UI
  // -------------------------
  return (
    <div className="space-y-4">
      {/* Top Bar: Title, Autosave, Countdown Timer, Submit */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-slate-500">
            <span className={isNeet ? "text-emerald-700" : "text-blue-700"}>
              {initialAttempt.examTrack}
            </span>
            <span>&bull;</span>
            <span>{initialAttempt.optionCount} Options per Question</span>
          </div>
          <h1 className="text-lg font-black text-slate-900">{initialAttempt.title}</h1>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`text-xs font-semibold flex items-center gap-1 ${
              saveState === "OFFLINE" ? "text-amber-700" : "text-slate-500"
            }`}
          >
            <Save
              className={`h-3.5 w-3.5 ${
                saveState === "OFFLINE" ? "text-amber-600" : "text-emerald-600"
              }`}
            />
            {saveState === "SAVING"
              ? "Autosaving..."
              : saveState === "SAVED"
                ? "Saved"
                : saveState === "OFFLINE"
                  ? "Offline (Queued)"
                  : "Ready"}
          </span>

          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-black border ${
              secondsLeft <= 60
                ? "bg-red-50 text-red-700 border-red-200 animate-pulse"
                : "bg-slate-100 text-slate-900 border-slate-200"
            }`}
          >
            <Clock className="h-4 w-4" />
            {formatTimer(secondsLeft)}
          </div>

          <button
            type="button"
            onClick={() => setShowConfirmSubmit(true)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white transition-colors shadow-xs ${
              isNeet ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            <Send className="h-3.5 w-3.5" />
            Submit Test
          </button>
        </div>
      </div>

      {submitError && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {submitError}
        </div>
      )}

      {/* Main Split: Question Area + Question Palette */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Question Card */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between min-h-[420px]">
          {currentQuestion && (
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-black">
                    Question {currentQuestion.questionNumber} of {questions.length}
                  </span>
                  <span className="text-xs font-bold text-slate-500">
                    {currentQuestion.sectionCode}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={toggleReviewFlag}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold border transition-colors ${
                    markedReview[currentQuestion.questionVersionId]
                      ? "bg-purple-50 text-purple-800 border-purple-300"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {markedReview[currentQuestion.questionVersionId]
                    ? "Marked for Review"
                    : "Mark for Review"}
                </button>
              </div>

              <p className="text-base font-bold text-slate-900 leading-relaxed">
                {currentQuestion.stem}
              </p>

              {/* Options List (4 for NEET, 5 for IMAT) */}
              <div className="space-y-2.5">
                {currentQuestion.options.map((option) => {
                  const isSelected = (answers[currentQuestion.questionVersionId] || []).includes(
                    option.id,
                  );
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => selectOption(option.id)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-center gap-3 cursor-pointer ${
                        isSelected
                          ? isNeet
                            ? "border-emerald-600 bg-emerald-50/70 text-emerald-950 font-semibold"
                            : "border-blue-600 bg-blue-50/70 text-blue-950 font-semibold"
                          : "border-slate-200 bg-white hover:border-slate-300 text-slate-800"
                      }`}
                    >
                      <span
                        className={`h-7 w-7 rounded-lg text-xs font-black flex items-center justify-center shrink-0 border ${
                          isSelected
                            ? isNeet
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-blue-600 text-white border-blue-600"
                            : "bg-slate-50 text-slate-700 border-slate-300"
                        }`}
                      >
                        {option.optionKey}
                      </span>
                      <span className="text-sm">{option.text}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer Navigation Controls */}
          <div className="mt-8 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={clearResponse}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear Response
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => navigateTo(currentIdx - 1)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" /> Previous
              </button>

              <button
                type="button"
                disabled={currentIdx === questions.length - 1}
                onClick={() => navigateTo(currentIdx + 1)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-40"
              >
                Save &amp; Next <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Question Palette Sidebar */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-5 h-fit">
          <div>
            <h3 className="text-sm font-black text-slate-900 mb-3">Question Palette</h3>
            <div className="grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentIdx;
                const isAnswered = (answers[q.questionVersionId]?.length || 0) > 0;
                const isMarked = Boolean(markedReview[q.questionVersionId]);
                const isVisited = Boolean(visited[q.questionVersionId]);

                let btnClass = "bg-slate-100 text-slate-600 border-slate-200";
                if (isMarked) {
                  btnClass = "bg-purple-600 text-white border-purple-600";
                } else if (isAnswered) {
                  btnClass = "bg-emerald-600 text-white border-emerald-600";
                } else if (isVisited) {
                  btnClass = "bg-amber-100 text-amber-900 border-amber-300";
                }

                return (
                  <button
                    key={q.questionVersionId}
                    type="button"
                    onClick={() => navigateTo(idx)}
                    className={`h-10 rounded-xl text-xs font-black border transition-all ${btnClass} ${
                      isCurrent ? "ring-2 ring-offset-2 ring-slate-900" : ""
                    }`}
                  >
                    {q.questionNumber}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-emerald-600" /> Answered
              </span>
              <span className="font-bold text-slate-900">{stats.answeredCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-purple-600" /> Marked for Review
              </span>
              <span className="font-bold text-slate-900">{stats.markedCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-3 w-3 rounded bg-slate-200" /> Unanswered
              </span>
              <span className="font-bold text-slate-900">{stats.unansweredCount}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onExit()}
            className="w-full py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-900 hover:bg-slate-50 border border-slate-200 transition-colors"
          >
            Exit Assessment
          </button>
        </div>
      </div>

      {/* Submission Confirmation Modal */}
      {showConfirmSubmit && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-xl space-y-4">
            <h3 className="text-lg font-black text-slate-900">Confirm Assessment Submission</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Once submitted, answers are locked and evaluated on the server using official{" "}
              <strong>{initialAttempt.examTrack}</strong> scoring rules.
            </p>

            <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 grid grid-cols-3 gap-2 text-center text-xs">
              <div>
                <div className="text-slate-500">Answered</div>
                <div className="font-black text-emerald-700 text-base">{stats.answeredCount}</div>
              </div>
              <div>
                <div className="text-slate-500">Marked</div>
                <div className="font-black text-purple-700 text-base">{stats.markedCount}</div>
              </div>
              <div>
                <div className="text-slate-500">Unanswered</div>
                <div className="font-black text-slate-700 text-base">{stats.unansweredCount}</div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setShowConfirmSubmit(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
              >
                Continue Test
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleSubmit}
                className={`px-5 py-2 rounded-xl text-xs font-bold text-white ${
                  isNeet ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                {isSubmitting ? "Scoring..." : "Confirm & Submit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
