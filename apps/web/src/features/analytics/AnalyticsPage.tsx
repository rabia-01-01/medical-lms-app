import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useAuth } from "../../shared/context/AuthContext";
import { apiClient } from "../../shared/api/client";
import {
  SectionRadarChart,
  SectionMasteryBarChart,
  ResponseDonutChart,
  ScoreTrendChart,
} from "./AnalyticsCharts";
import {
  BarChart3,
  TrendingUp,
  AlertTriangle,
  Target,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Award,
  BookOpen,
  ArrowRight,
  Compass,
  Layers,
  Clock,
  Bot,
  Users,
  Download,
} from "lucide-react";

export const AnalyticsPage: React.FC = () => {
  const { activeTrack, availableTracks, setActiveTrack, canUploadResources } = useAuth();
  const track = activeTrack || "NEET_UG";
  const isNeet = track === "NEET_UG";
  const showTrackSwitcher = canUploadResources || availableTracks.length > 1;

  const {
    data: report,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["analytics", track],
    queryFn: () => apiClient.getAnalyticsOverview(track),
  });

  const { data: cohortSummary } = useQuery({
    queryKey: ["analytics-cohort", track],
    queryFn: () => apiClient.getCohortAnalytics(track),
    enabled: canUploadResources,
  });

  const handleExportCsv = () => {
    if (!report) return;
    const header =
      "Assessment,Submitted At,Raw Score,Max Score,Percentage,Accuracy %,Correct,Incorrect,Skipped\n";
    const rows = report.scoreHistory
      .map(
        (r) =>
          `"${r.assessmentTitle.replace(/"/g, '""')}","${r.submittedAt}",${r.rawScore},${r.maxPossibleScore},${r.percentage},${r.accuracyPercentage},${r.correctCount},${r.incorrectCount},${r.unansweredCount}`,
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `medprep-${track.toLowerCase()}-analytics.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const priorityBadge = (priority: "HIGH" | "MEDIUM" | "LOW") => {
    switch (priority) {
      case "HIGH":
        return "bg-red-50 text-red-700 border-red-200";
      case "MEDIUM":
        return "bg-amber-50 text-amber-800 border-amber-200";
      default:
        return "bg-emerald-50 text-emerald-800 border-emerald-200";
    }
  };

  const masteryBadge = (level: "STRONG" | "MODERATE" | "NEEDS_FOCUS") => {
    switch (level) {
      case "STRONG":
        return "bg-emerald-50 text-emerald-800 border-emerald-200";
      case "MODERATE":
        return "bg-amber-50 text-amber-800 border-amber-200";
      default:
        return "bg-red-50 text-red-700 border-red-200";
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div
              className={`flex items-center gap-2 text-xs font-black uppercase tracking-wider mb-2 ${
                isNeet ? "text-emerald-700" : "text-blue-700"
              }`}
            >
              <BarChart3 className="h-4 w-4" />
              Performance &amp; Revision Intelligence &bull; {track}
            </div>
            <h1 className="text-2xl font-black text-slate-900">
              {isNeet ? "NEET-UG Analytical Report Hub" : "IMAT Analytical Report Hub"}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {isNeet
                ? "Track-specific accuracy, subject breakdown (Physics, Chemistry, Biology), 720-mark projection, and weak-topic revision priorities."
                : "Section-wise accuracy (Reading Skills, Logical Reasoning, Biology, Chemistry, Physics & Math), 90-mark benchmarking, and revision guidance."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {showTrackSwitcher && (
              <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setActiveTrack("NEET_UG")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    isNeet
                      ? "bg-emerald-600 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  NEET-UG
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTrack("IMAT")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                    !isNeet
                      ? "bg-blue-600 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  IMAT
                </button>
              </div>
            )}

            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-800 bg-amber-50 px-3 py-2 rounded-xl border border-amber-200">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Raw NEET &amp; IMAT Scores Strictly Segregated
            </div>

            {report && report.totalAttempts > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            )}
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-32 rounded-2xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center text-sm text-red-700">
          Failed to generate analytical report:{" "}
          {error instanceof Error ? error.message : "Unknown error"}
        </div>
      ) : !report || report.totalAttempts === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center shadow-xs">
          <div className="max-w-md mx-auto space-y-3">
            <div
              className={`h-12 w-12 rounded-xl flex items-center justify-center mx-auto ${
                isNeet ? "bg-emerald-50 text-emerald-700" : "bg-blue-50 text-blue-700"
              }`}
            >
              <TrendingUp className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              No Completed {isNeet ? "NEET-UG" : "IMAT"} Assessments Yet
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Your analytical report, section accuracy radar, score benchmark, and weak-topic
              revision plan are computed automatically from your submitted attempts. Complete a test
              to generate your live report.
            </p>
            <div className="pt-2">
              <Link
                to="/assessments"
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-colors shadow-xs ${
                  isNeet ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                Go to Assessments
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* KPI Summary Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Assessments Completed</span>
                <Award className={`h-4 w-4 ${isNeet ? "text-emerald-600" : "text-blue-600"}`} />
              </div>
              <div className="text-3xl font-black text-slate-900 mt-2">{report.totalAttempts}</div>
              <div className="text-[11px] text-slate-500 mt-1">
                {report.totalQuestionsSolved} total questions evaluated
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Overall Accuracy</span>
                <Target className={`h-4 w-4 ${isNeet ? "text-emerald-600" : "text-blue-600"}`} />
              </div>
              <div className="text-3xl font-black text-slate-900 mt-2">
                {report.overallAccuracyPercentage}%
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Average raw score ratio: {report.overallScorePercentage}%
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Projected Exam Score</span>
                <TrendingUp
                  className={`h-4 w-4 ${isNeet ? "text-emerald-600" : "text-blue-600"}`}
                />
              </div>
              <div className="text-3xl font-black text-slate-900 mt-2">
                {report.benchmark.projectedExamScore}
                <span className="text-sm font-bold text-slate-400">
                  {" "}
                  / {report.benchmark.maxScaleScore}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Target benchmark: {report.benchmark.targetCompetitiveThreshold} /{" "}
                {report.benchmark.maxScaleScore}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>Response Breakdown</span>
                <Layers className="h-4 w-4 text-slate-500" />
              </div>
              <div className="flex items-center gap-3 mt-3 text-xs font-bold">
                <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {report.totalCorrect}
                </span>
                <span className="inline-flex items-center gap-1 text-red-700 bg-red-50 px-2.5 py-1 rounded-lg border border-red-200">
                  <XCircle className="h-3.5 w-3.5" />
                  {report.totalIncorrect}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200">
                  <MinusCircle className="h-3.5 w-3.5" />
                  {report.totalUnanswered}
                </span>
              </div>
              <div className="text-[11px] text-slate-500 mt-2">
                Best attempt: {report.benchmark.studentBestPercentage}%
              </div>
            </div>
          </div>

          {/* Score Benchmarking + Radar & Progression */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Radar + Focus Legend */}
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
              <div>
                <h2 className="text-base font-black text-slate-900">Section Accuracy Radar</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Subject mastery computed strictly within {track}
                </p>
              </div>
              <div className="my-2">
                <SectionRadarChart sections={report.sectionBreakdown} isNeet={isNeet} />
              </div>
              <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs">
                {report.strengths.length > 0 && (
                  <div className="text-emerald-800">
                    <strong>Strengths:</strong> {report.strengths.join(", ")}
                  </div>
                )}
                {report.focusAreas.length > 0 && (
                  <div className="text-rose-700">
                    <strong>Needs Focus:</strong> {report.focusAreas.join(", ")}
                  </div>
                )}
              </div>
            </div>

            {/* Score Benchmarking & Trend */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-black text-slate-900">
                    Score Benchmarking &amp; Historical Progression
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Actual marks and accuracy progression across submitted {track} evaluations
                  </p>
                </div>
                <span className="text-xs font-bold px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                  {report.benchmark.cohortAveragePercentage !== null
                    ? `Peer Cohort Avg: ${report.benchmark.cohortAveragePercentage}% (${report.benchmark.cohortAttemptCount} attempts)`
                    : "Cohort Benchmark: Awaiting peer attempts"}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">Your Average</div>
                  <div className="text-xl font-black text-slate-900 mt-0.5">
                    {report.benchmark.studentAveragePercentage}%
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">
                    Best Attempt Raw Score
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-0.5">
                    {report.benchmark.studentBestRawScore}{" "}
                    <span className="text-xs font-semibold text-slate-500">
                      ({report.benchmark.studentBestPercentage}%)
                    </span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] font-bold text-slate-500 uppercase">
                    Latest Submitted Score
                  </div>
                  <div className="text-xl font-black text-slate-900 mt-0.5">
                    {report.benchmark.studentLatestRawScore}
                  </div>
                </div>
              </div>

              <ScoreTrendChart history={report.scoreHistory} isNeet={isNeet} />
            </div>
          </div>

          {/* Visual Focus & Accuracy Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
              <div>
                <h2 className="text-base font-black text-slate-900">
                  Focus Priority Chart (Weakest to Strongest)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Red bars show subjects below 45% accuracy that need immediate revision first
                </p>
              </div>
              <SectionMasteryBarChart sections={report.sectionBreakdown} />
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between gap-3">
              <div>
                <h2 className="text-base font-black text-slate-900">Answer Outcome Mix</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Proportion of correct, wrong, and skipped questions
                </p>
              </div>
              <ResponseDonutChart
                correct={report.totalCorrect}
                incorrect={report.totalIncorrect}
                unanswered={report.totalUnanswered}
              />
              <div className="pt-3 border-t border-slate-100 text-[11px] text-slate-500 text-center">
                Aim to cut incorrect guesses to protect negative marking.
              </div>
            </div>
          </div>

          {/* Section-Wise Performance Analysis */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div>
              <h2 className="text-base font-black text-slate-900">
                Section-Wise Performance Analysis
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Marks, coverage, and answer accuracy broken down by official {track} exam section
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {report.sectionBreakdown.map((sec) => (
                <div
                  key={sec.sectionCode}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-slate-900">{sec.sectionLabel}</span>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${masteryBadge(
                        sec.masteryLevel,
                      )}`}
                    >
                      {sec.masteryLevel.replace("_", " ")}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-white rounded-lg p-2 border border-slate-200">
                      <div className="text-[10px] font-bold text-slate-400">Accuracy</div>
                      <div className="text-sm font-black text-slate-900">
                        {sec.accuracyPercentage}%
                      </div>
                    </div>
                    <div className="bg-white rounded-lg p-2 border border-slate-200">
                      <div className="text-[10px] font-bold text-slate-400">Score</div>
                      <div className="text-sm font-black text-slate-900">
                        {sec.rawScore}/{sec.maxScore}
                      </div>
                    </div>
                    <div className="bg-white rounded-lg p-2 border border-slate-200">
                      <div className="text-[10px] font-bold text-slate-400">Coverage</div>
                      <div className="text-sm font-black text-slate-900">
                        {sec.coveragePercentage}%
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 pt-1">
                    <span className="text-emerald-700">{sec.correctCount} Correct</span>
                    <span className="text-red-700">{sec.incorrectCount} Wrong</span>
                    <span className="text-slate-500">{sec.unansweredCount} Skipped</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Revision Intelligence Cards */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Compass className={`h-4 w-4 ${isNeet ? "text-emerald-600" : "text-blue-600"}`} />
                  Revision Intelligence &amp; Weak-Topic Action Plan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Recommendations ranked by missed questions and section accuracy across your
                  attempts
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  to="/resources"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200"
                >
                  <BookOpen className="h-3.5 w-3.5" /> Study Notes &amp; DPPs
                </Link>
                <Link
                  to="/assessments"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white ${
                    isNeet ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700"
                  }`}
                >
                  Practice More
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.revisionIntelligence.map((item) => (
                <div
                  key={item.topicKey}
                  className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{item.topicTitle}</span>
                    <span
                      className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border shrink-0 ${priorityBadge(
                        item.priority,
                      )}`}
                    >
                      {item.priority} PRIORITY
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.recommendation}</p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500">
                      <span>Accuracy: {item.accuracyPercentage}%</span>
                      <span>&bull;</span>
                      <span>
                        {item.correctCount}✓ / {item.incorrectCount}✗ / {item.unansweredCount}—
                      </span>
                    </div>
                    <Link
                      to={`/tutor?topic=${encodeURIComponent(item.topicTitle)}`}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
                    >
                      <Bot className="h-3.5 w-3.5" /> Ask AI Tutor
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {canUploadResources && cohortSummary && (
            <div className="bg-white rounded-2xl border border-purple-200 p-6 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Users className="h-4 w-4 text-purple-700" />
                  Institutional Cohort Summary ({cohortSummary.examTrack})
                </h2>
                <span className="text-xs font-bold text-purple-800 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
                  {cohortSummary.totalStudentsEvaluated} Learners Evaluated &bull;{" "}
                  {cohortSummary.totalSubmittedAttempts} Attempts
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 font-bold">Cohort Average Score</div>
                  <div className="text-xl font-black text-slate-900 mt-0.5">
                    {cohortSummary.cohortAveragePercentage}%
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 font-bold">Cohort Accuracy</div>
                  <div className="text-xl font-black text-emerald-700 mt-0.5">
                    {cohortSummary.cohortAverageAccuracyPercentage}%
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500 font-bold">Highest Raw Score</div>
                  <div className="text-xl font-black text-slate-900 mt-0.5">
                    {cohortSummary.highestRawScore} / {cohortSummary.maxScaleScore}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Completed Assessments History Table */}
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              <Clock className="h-4 w-4 text-slate-500" />
              Completed Assessment Log ({report.scoreHistory.length})
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Assessment</th>
                    <th className="py-2.5 pr-4">Submitted</th>
                    <th className="py-2.5 pr-4">Score</th>
                    <th className="py-2.5 pr-4">Accuracy</th>
                    <th className="py-2.5">Breakdown (C / I / S)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...report.scoreHistory].reverse().map((row) => (
                    <tr key={row.attemptId} className="hover:bg-slate-50">
                      <td className="py-3 pr-4 font-bold text-slate-900">{row.assessmentTitle}</td>
                      <td className="py-3 pr-4 text-slate-500">
                        {new Date(row.submittedAt).toLocaleString()}
                      </td>
                      <td className="py-3 pr-4 font-black text-slate-900">
                        {row.rawScore} / {row.maxPossibleScore} ({row.percentage}%)
                      </td>
                      <td className="py-3 pr-4 font-bold text-emerald-700">
                        {row.accuracyPercentage}%
                      </td>
                      <td className="py-3 text-slate-600 font-semibold">
                        {row.correctCount} / {row.incorrectCount} / {row.unansweredCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
