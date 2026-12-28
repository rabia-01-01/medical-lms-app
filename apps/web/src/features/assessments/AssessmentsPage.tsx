import React, { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import type {
  AssessmentAttemptDto,
  AssessmentResultDto,
  AssessmentSummaryDto,
  AssessmentType,
  ExamTrackCode,
} from "@MedPrep/api-contracts";
import { useAuth } from "../../shared/context/AuthContext";
import { apiClient } from "../../shared/api/client";
import { ExamRunner } from "./ExamRunner";
import { AssessmentLobby } from "./AssessmentLobby";
import {
  Clock,
  ShieldCheck,
  Play,
  Award,
  CheckCircle2,
  Layers,
  AlertCircle,
  BarChart3,
  PlusCircle,
  Trash2,
  X,
} from "lucide-react";

export const AssessmentsPage: React.FC = () => {
  const { activeTrack, canUploadResources } = useAuth();
  const track = activeTrack || "NEET_UG";
  const isNeet = track === "NEET_UG";
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [lobbyAssessment, setLobbyAssessment] = useState<AssessmentSummaryDto | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<AssessmentAttemptDto | null>(null);
  const [recentResults, setRecentResults] = useState<Record<string, AssessmentResultDto>>({});
  const [startingId, setStartingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [quizTitle, setQuizTitle] = useState("");
  const [quizType, setQuizType] = useState<AssessmentType>("TOPIC_PRACTICE");
  const [quizTrack, setQuizTrack] = useState<ExamTrackCode>(track);
  const [quizDuration, setQuizDuration] = useState<number>(20);
  const [neededCount, setNeededCount] = useState<number>(5);
  const [selectedVersionIds, setSelectedVersionIds] = useState<string[]>([]);
  const [isCreatingQuiz, setIsCreatingQuiz] = useState(false);
  const [createQuizError, setCreateQuizError] = useState<string | null>(null);

  const activeAttemptKey = `medprep_active_attempt_${track}`;

  // Recover in-progress attempt automatically after browser refresh
  useEffect(() => {
    const savedAttemptId = sessionStorage.getItem(activeAttemptKey);
    if (!savedAttemptId || activeAttempt) return;
    let cancelled = false;
    apiClient
      .getAttempt(savedAttemptId)
      .then((recovered) => {
        if (!cancelled && recovered.examTrack === track) {
          setActiveAttempt(recovered);
        }
      })
      .catch(() => {
        sessionStorage.removeItem(activeAttemptKey);
      });
    return () => {
      cancelled = true;
    };
  }, [activeAttemptKey, track, activeAttempt]);

  const {
    data: assessments = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["assessments", track],
    queryFn: () => apiClient.listAssessments(track),
  });

  const { data: bankQuestions = [] } = useQuery({
    queryKey: ["faculty-questions", quizTrack],
    queryFn: () => apiClient.listQuestions(quizTrack),
    enabled: canUploadResources && showCreateModal,
  });

  const publishedForQuizTrack = bankQuestions.filter(
    (q) =>
      q.currentVersion.examTrack === quizTrack && q.currentVersion.reviewStatus === "PUBLISHED",
  );

  const handleOpenCreateModal = () => {
    setQuizTrack(track);
    setQuizTitle(
      track === "IMAT" ? "IMAT Custom Quiz Assessment" : "NEET-UG Custom Quiz Assessment",
    );
    setCreateQuizError(null);
    setSelectedVersionIds([]);
    setShowCreateModal(true);
  };

  const handleAutoPickCount = (countVal: number) => {
    const safeCount = Math.max(1, countVal);
    setNeededCount(safeCount);
    setSelectedVersionIds(
      publishedForQuizTrack.slice(0, safeCount).map((q) => q.currentVersion.id),
    );
  };

  const handleCreateQuizSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateQuizError(null);
    const chosenIds =
      selectedVersionIds.length > 0
        ? selectedVersionIds
        : publishedForQuizTrack.slice(0, Math.max(1, neededCount)).map((q) => q.currentVersion.id);

    if (chosenIds.length === 0) {
      setCreateQuizError(
        `No PUBLISHED questions found in ${quizTrack} Question Bank. Publish questions first.`,
      );
      return;
    }

    setIsCreatingQuiz(true);
    try {
      const created = await apiClient.createAssessment({
        title: quizTitle.trim(),
        examTrack: quizTrack,
        examYear: 2026,
        assessmentType: quizType,
        durationMinutes: quizDuration,
        questionVersionIds: chosenIds,
      });
      setShowCreateModal(false);
      setStatusBanner(`Created assessment "${created.title}" (${created.questionCount} Qs).`);
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
    } catch (err: unknown) {
      setCreateQuizError(err instanceof Error ? err.message : "Failed to create quiz.");
    } finally {
      setIsCreatingQuiz(false);
    }
  };

  const handleDeleteAssessment = async (assessmentId: string, title: string) => {
    setLaunchError(null);
    setDeletingId(assessmentId);
    try {
      await apiClient.deleteAssessment(assessmentId);
      setStatusBanner(`Deleted assessment "${title}".`);
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
    } catch (err: unknown) {
      setLaunchError(err instanceof Error ? err.message : "Failed to delete assessment.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleConfirmStart = async (assessment: AssessmentSummaryDto) => {
    setLaunchError(null);
    setStartingId(assessment.id);
    try {
      const attempt = await apiClient.startAttempt(assessment.id);
      sessionStorage.setItem(activeAttemptKey, attempt.attemptId);
      setLobbyAssessment(null);
      setActiveAttempt(attempt);
    } catch (err: unknown) {
      setLaunchError(err instanceof Error ? err.message : "Failed to start assessment.");
      setLobbyAssessment(null);
    } finally {
      setStartingId(null);
    }
  };

  if (activeAttempt) {
    return (
      <ExamRunner
        initialAttempt={activeAttempt}
        onExit={(completedResult, goToAnalytics) => {
          sessionStorage.removeItem(activeAttemptKey);
          if (completedResult) {
            setRecentResults((prev) => ({
              ...prev,
              [completedResult.assessmentId]: completedResult,
            }));
            queryClient.invalidateQueries({ queryKey: ["analytics"] });
          }
          setActiveAttempt(null);
          if (goToAnalytics) {
            navigate("/analytics");
          }
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div
              className={`flex items-center gap-2 text-xs font-black uppercase tracking-wider mb-2 ${
                isNeet ? "text-emerald-700" : "text-blue-700"
              }`}
            >
              <Clock className="h-4 w-4" />
              Examination Assessment Engine &bull; {track}
            </div>
            <h1 className="text-2xl font-black text-slate-900">
              {isNeet ? "NEET-UG Practice & Mock Examinations" : "IMAT Official Simulation Tests"}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {isNeet
                ? "4-option MCQ engine, +4/-1 scoring, server-enforced timers, autosave, and instant NCERT solution review."
                : "5-option MCQ engine, +1.5/-0.4 scoring across 5 discrete MUR sections with server-enforced deadlines and solution review."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {canUploadResources && (
              <button
                type="button"
                onClick={handleOpenCreateModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors shadow-xs"
              >
                <PlusCircle className="h-4 w-4 text-emerald-400" />
                Create Quiz / Assessment
              </button>
            )}

            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs flex items-center gap-2 shrink-0">
              <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
              <div>
                <div className="font-bold text-slate-900">Server-Authoritative Scoring</div>
                <div className="text-[11px] text-slate-500">
                  Answer keys withheld until final submission
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {statusBanner && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            {statusBanner}
          </span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="font-bold text-emerald-700 hover:text-emerald-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {launchError && (
        <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {launchError}
        </div>
      )}

      {/* Assessment Catalog */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-56 bg-white rounded-2xl border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="p-6 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm text-center">
          Failed to load assessments: {error instanceof Error ? error.message : "Unknown error"}
        </div>
      ) : assessments.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
          No assessments published for {track} yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {assessments.map((item) => {
            const lastResult = recentResults[item.id];
            const isStarting = startingId === item.id;
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between space-y-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md border ${
                        isNeet
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-blue-50 text-blue-800 border-blue-200"
                      }`}
                    >
                      {item.assessmentType.replace("_", " ")}
                    </span>
                    <span className="text-xs font-bold text-slate-500">
                      {item.optionCount} Options / Question
                    </span>
                  </div>

                  <h2 className="text-lg font-black text-slate-900">{item.title}</h2>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-3 gap-2 pt-2">
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        Questions
                      </div>
                      <div className="text-sm font-black text-slate-900 mt-0.5">
                        {item.questionCount}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
                      <div className="text-[10px] font-bold uppercase text-slate-400">Duration</div>
                      <div className="text-sm font-black text-slate-900 mt-0.5">
                        {item.durationMinutes} mins
                      </div>
                    </div>
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        Max Marks
                      </div>
                      <div className="text-sm font-black text-slate-900 mt-0.5">
                        {item.maxMarks}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <Layers className="h-3.5 w-3.5 text-slate-400 mr-1" />
                    {item.sections.map((sec) => (
                      <span
                        key={sec}
                        className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700"
                      >
                        {sec}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 space-y-3">
                  {lastResult && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
                      <span className="flex items-center gap-1.5 font-bold">
                        <Award className="h-4 w-4 text-emerald-700" />
                        Latest Score: {lastResult.rawScore} / {lastResult.maxPossibleScore}
                      </span>
                      <div className="flex items-center gap-3">
                        <span className="font-semibold">
                          Accuracy: {lastResult.accuracyPercentage}%
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate("/analytics")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-700 text-white font-bold hover:bg-emerald-800 transition-colors"
                        >
                          <BarChart3 className="h-3.5 w-3.5" />
                          Report
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {item.markingSummary}
                    </span>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={isStarting}
                        onClick={() => setLobbyAssessment(item)}
                        className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-colors shadow-xs shrink-0 ${
                          isNeet
                            ? "bg-emerald-600 hover:bg-emerald-700"
                            : "bg-blue-600 hover:bg-blue-700"
                        }`}
                      >
                        <Play className="h-3.5 w-3.5" />
                        {isStarting ? "Starting..." : lastResult ? "Retake Test" : "Start Test"}
                      </button>

                      {canUploadResources && (
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => handleDeleteAssessment(item.id, item.title)}
                          title="Delete assessment"
                          aria-label={`Delete ${item.title}`}
                          className="p-2.5 rounded-xl text-red-600 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors shrink-0 disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {lobbyAssessment && (
        <AssessmentLobby
          assessment={lobbyAssessment}
          isStarting={startingId === lobbyAssessment.id}
          onConfirmStart={() => handleConfirmStart(lobbyAssessment)}
          onCancel={() => setLobbyAssessment(null)}
        />
      )}

      {showCreateModal && canUploadResources && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <h2 className="text-base font-black">Create Quiz / Assessment</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateQuizSubmit} className="p-6 overflow-y-auto space-y-4">
              {createQuizError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                  {createQuizError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Track</label>
                  <select
                    value={quizTrack}
                    onChange={(e) => {
                      setQuizTrack(e.target.value as ExamTrackCode);
                      setSelectedVersionIds([]);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    <option value="NEET_UG">NEET-UG</option>
                    <option value="IMAT">IMAT</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Type</label>
                  <select
                    value={quizType}
                    onChange={(e) => setQuizType(e.target.value as AssessmentType)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                  >
                    <option value="TOPIC_PRACTICE">Topic Practice</option>
                    <option value="SUBJECT_TEST">Subject Test</option>
                    <option value="FULL_MOCK">Full Mock</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    No. of Qs Needed
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={Math.max(180, publishedForQuizTrack.length)}
                    value={neededCount}
                    onChange={(e) => handleAutoPickCount(Number(e.target.value) || 1)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Duration (mins)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={quizDuration}
                    onChange={(e) => setQuizDuration(Number(e.target.value) || 20)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Quiz / Assessment Title *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5 text-xs">
                  <span className="font-bold text-slate-700">
                    Published {quizTrack} Questions ({publishedForQuizTrack.length} available)
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAutoPickCount(neededCount)}
                    className="text-emerald-700 font-bold hover:underline"
                  >
                    Auto-select {neededCount} Qs
                  </button>
                </div>
                <div className="max-h-48 overflow-y-auto space-y-2 border border-slate-200 rounded-xl p-3 bg-slate-50">
                  {publishedForQuizTrack.map((q) => {
                    const v = q.currentVersion;
                    const checked = selectedVersionIds.includes(v.id);
                    return (
                      <label
                        key={v.id}
                        className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white border border-slate-200 cursor-pointer text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedVersionIds((prev) =>
                              e.target.checked ? [...prev, v.id] : prev.filter((id) => id !== v.id),
                            )
                          }
                          className="mt-0.5 h-4 w-4 text-emerald-600 rounded"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-slate-800">{v.sectionCode}</div>
                          <p className="text-slate-600 line-clamp-2">{v.questionText}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingQuiz}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                >
                  {isCreatingQuiz ? "Publishing..." : "Publish Quiz"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
