import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import type {
  AssessmentAttemptDto,
  AssessmentResultDto,
  AssessmentSummaryDto,
} from "@MedPrep/api-contracts";
import { useAuth } from "../../shared/context/AuthContext";
import { apiClient } from "../../shared/api/client";
import { ExamRunner } from "./ExamRunner";
import {
  Clock,
  ShieldCheck,
  Play,
  Award,
  CheckCircle2,
  Layers,
  AlertCircle,
  BarChart3,
} from "lucide-react";

export const AssessmentsPage: React.FC = () => {
  const { activeTrack } = useAuth();
  const track = activeTrack || "NEET_UG";
  const isNeet = track === "NEET_UG";
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [activeAttempt, setActiveAttempt] = useState<AssessmentAttemptDto | null>(null);
  const [recentResults, setRecentResults] = useState<Record<string, AssessmentResultDto>>({});
  const [startingId, setStartingId] = useState<string | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);

  const {
    data: assessments = [],
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["assessments", track],
    queryFn: () => apiClient.listAssessments(track),
  });

  const handleStartTest = async (assessment: AssessmentSummaryDto) => {
    setLaunchError(null);
    setStartingId(assessment.id);
    try {
      const attempt = await apiClient.startAttempt(assessment.id);
      setActiveAttempt(attempt);
    } catch (err: unknown) {
      setLaunchError(err instanceof Error ? err.message : "Failed to start assessment.");
    } finally {
      setStartingId(null);
    }
  };

  if (activeAttempt) {
    return (
      <ExamRunner
        initialAttempt={activeAttempt}
        onExit={(completedResult, goToAnalytics) => {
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

                    <button
                      type="button"
                      disabled={isStarting}
                      onClick={() => handleStartTest(item)}
                      className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-colors shadow-xs shrink-0 ${
                        isNeet
                          ? "bg-emerald-600 hover:bg-emerald-700"
                          : "bg-blue-600 hover:bg-blue-700"
                      }`}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {isStarting ? "Starting..." : lastResult ? "Retake Test" : "Start Test"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
