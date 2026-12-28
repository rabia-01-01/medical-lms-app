import React, { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AssessmentType,
  DifficultyLevel,
  ExamTrackCode,
  OptionKey,
  QuestionContainerDto,
} from "@MedPrep/api-contracts";
import { apiClient } from "../../shared/api/client";
import { NEET_SYLLABUS_PACKAGE, IMAT_SYLLABUS_PACKAGE } from "../curriculum/syllabusData";
import { AIQuestionGeneratorModal } from "./AIQuestionGeneratorModal";
import { AIFacultyReviewQueue } from "./AIFacultyReviewQueue";
import { BulkQuestionComposer } from "./BulkQuestionComposer";
import {
  Sparkles,
  PlusCircle,
  CheckCircle2,
  KeyRound,
  FileCheck,
  AlertCircle,
  Image as ImageIcon,
  GitBranch,
  Send,
  Layers,
  ClipboardList,
  X,
} from "lucide-react";

type WorkspaceTab = "BANK" | "AUTHOR" | "AI_QUEUE";

const NEET_SECTIONS = ["NEET_PHYSICS", "NEET_CHEMISTRY", "NEET_BIOLOGY"];
const IMAT_SECTIONS = ["IMAT_READING", "IMAT_LOGIC", "IMAT_BIO", "IMAT_CHEM", "IMAT_MATH_PHYS"];

export const QuestionAuthoringPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("BANK");
  const [authorMode, setAuthorMode] = useState<"SINGLE" | "BULK">("SINGLE");
  const [trackFilter, setTrackFilter] = useState<ExamTrackCode | "ALL">("ALL");
  const [questionLimit, setQuestionLimit] = useState<string>("");
  const [selectedVersionIds, setSelectedVersionIds] = useState<string[]>([]);
  const [bulkPublishTarget, setBulkPublishTarget] = useState<number>(10);
  const [isBulkPublishing, setIsBulkPublishing] = useState(false);
  const [showAIGenerator, setShowAIGenerator] = useState(false);
  const [showCreateAssessment, setShowCreateAssessment] = useState(false);

  // Authoring form state (Manual Editor / New Revision)
  const [revisionQuestionId, setRevisionQuestionId] = useState<string | null>(null);
  const [examTrack, setExamTrack] = useState<ExamTrackCode>("NEET_UG");
  const [sectionCode, setSectionCode] = useState<string>("NEET_BIOLOGY");
  const [syllabusNodeId, setSyllabusNodeId] = useState<string>("");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("MEDIUM");
  const [publishImmediately, setPublishImmediately] = useState(true);
  const [questionText, setQuestionText] = useState("");
  const [optionTexts, setOptionTexts] = useState<Record<OptionKey, string>>({
    A: "",
    B: "",
    C: "",
    D: "",
    E: "",
  });
  const [correctOptionKey, setCorrectOptionKey] = useState<OptionKey>("A");
  const [explanation, setExplanation] = useState("");
  const [sourceReference, setSourceReference] = useState("");
  const [diagramDataUrl, setDiagramDataUrl] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const { data: questions = [], isLoading } = useQuery({
    queryKey: ["faculty-questions", trackFilter],
    queryFn: () => apiClient.listQuestions(trackFilter === "ALL" ? undefined : trackFilter),
  });

  const { data: pendingReviews = [] } = useQuery({
    queryKey: ["ai-pending-reviews"],
    queryFn: () => apiClient.getPendingAIReviews(),
  });

  const optionKeys: OptionKey[] =
    examTrack === "NEET_UG" ? ["A", "B", "C", "D"] : ["A", "B", "C", "D", "E"];
  const sectionOptions = examTrack === "NEET_UG" ? NEET_SECTIONS : IMAT_SECTIONS;
  const syllabusPkg = examTrack === "NEET_UG" ? NEET_SYLLABUS_PACKAGE : IMAT_SYLLABUS_PACKAGE;
  const syllabusUnits = syllabusPkg.subjects.flatMap((s) =>
    s.units.map((u) => ({ id: u.id, title: `${s.shortName}: ${u.title}` })),
  );

  // Create Assessment modal state
  const [assmtTrack, setAssmtTrack] = useState<ExamTrackCode>("NEET_UG");
  const [assmtTitle, setAssmtTitle] = useState("");
  const [assmtType, setAssmtType] = useState<AssessmentType>("TOPIC_PRACTICE");
  const [assmtDuration, setAssmtDuration] = useState(20);
  const [assmtNeededCount, setAssmtNeededCount] = useState<number>(5);
  const [selectedQuestionVersionIds, setSelectedQuestionVersionIds] = useState<string[]>([]);
  const [isCreatingAssmt, setIsCreatingAssmt] = useState(false);
  const [assmtError, setAssmtError] = useState<string | null>(null);

  const handleTrackSwitch = (nextTrack: ExamTrackCode) => {
    setExamTrack(nextTrack);
    setSectionCode(nextTrack === "NEET_UG" ? "NEET_BIOLOGY" : "IMAT_BIO");
    setSyllabusNodeId("");
    if (nextTrack === "NEET_UG" && correctOptionKey === "E") {
      setCorrectOptionKey("A");
    }
  };

  const handleDiagramUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setDiagramDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const resetAuthorForm = () => {
    setRevisionQuestionId(null);
    setSyllabusNodeId("");
    setQuestionText("");
    setOptionTexts({ A: "", B: "", C: "", D: "", E: "" });
    setCorrectOptionKey("A");
    setExplanation("");
    setSourceReference("");
    setDiagramDataUrl(null);
    setFormError(null);
  };

  const openForRevision = (q: QuestionContainerDto) => {
    const v = q.currentVersion;
    setRevisionQuestionId(q.id);
    setExamTrack(v.examTrack);
    setSectionCode(v.sectionCode);
    setSyllabusNodeId(v.syllabusNodeId || "");
    setDifficulty(v.difficulty);
    setQuestionText(v.questionText);
    const map: Record<OptionKey, string> = { A: "", B: "", C: "", D: "", E: "" };
    v.options.forEach((o) => {
      map[o.optionKey] = o.optionText;
    });
    setOptionTexts(map);
    setCorrectOptionKey(v.correctOptionKey);
    setExplanation(v.explanation);
    setSourceReference(v.sourceReference || "");
    setDiagramDataUrl(v.diagramDataUrl);
    setFormError(null);
    setFormSuccess(null);
    setActiveTab("AUTHOR");
  };

  const handleAuthorSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setIsSaving(true);

    const matchedUnit = syllabusUnits.find((u) => u.id === syllabusNodeId);

    const payload = {
      examTrack,
      examVersionId: examTrack === "IMAT" ? "ver-imat-2026" : "ver-neet-2026",
      sectionCode,
      syllabusNodeId: syllabusNodeId || null,
      syllabusNodeTitle: matchedUnit ? matchedUnit.title : null,
      questionType: "SINGLE_SELECT_MCQ" as const,
      questionText: questionText.trim(),
      difficulty,
      options: optionKeys.map((k) => ({
        optionKey: k,
        optionText: optionTexts[k].trim(),
      })),
      correctOptionKey,
      explanation: explanation.trim(),
      sourceReference: sourceReference.trim() || null,
      diagramDataUrl,
      contentScope: "INSTITUTION" as const,
    };

    try {
      if (revisionQuestionId) {
        const nextVer = await apiClient.createQuestionVersion(revisionQuestionId, payload);
        if (publishImmediately) {
          await apiClient.reviewQuestionVersion(nextVer.id, { decision: "PUBLISH" });
          setFormSuccess(
            `Published revision v${nextVer.versionNumber} directly to Question Bank & Assessments (${examTrack}).`,
          );
        } else {
          setFormSuccess(`Saved immutable revision v${nextVer.versionNumber} in DRAFT status.`);
        }
      } else {
        const created = await apiClient.createQuestion(payload);
        if (publishImmediately) {
          await apiClient.reviewQuestionVersion(created.currentVersion.id, {
            decision: "PUBLISH",
          });
          setFormSuccess(
            `Published question v1 directly to Question Bank & live ${examTrack} Assessments.`,
          );
        } else {
          setFormSuccess("Created new question container (v1) in DRAFT status.");
        }
      }
      resetAuthorForm();
      queryClient.invalidateQueries({ queryKey: ["faculty-questions"] });
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      setActiveTab("BANK");
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Failed to save question.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleReviewAction = async (
    versionId: string,
    decision: "SUBMIT_FOR_REVIEW" | "APPROVE" | "PUBLISH",
  ) => {
    await apiClient.reviewQuestionVersion(versionId, { decision });
    queryClient.invalidateQueries({ queryKey: ["faculty-questions"] });
    if (decision === "PUBLISH") {
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      setFormSuccess("Question published and synced to the Assessments tab.");
    }
  };

  const unpublishedDisplayed = displayedQuestionsList();
  function displayedQuestionsList() {
    const base =
      questionLimit.trim() !== "" &&
      Number.isFinite(Number(questionLimit)) &&
      Number(questionLimit) > 0
        ? questions.slice(0, Number(questionLimit))
        : questions;
    return base;
  }

  const handleBulkPublishSelected = async () => {
    const targetIds = selectedVersionIds.slice(0, 50);
    if (targetIds.length === 0) return;
    setFormError(null);
    setFormSuccess(null);
    setIsBulkPublishing(true);
    try {
      await apiClient.bulkReviewQuestionVersions({
        versionIds: targetIds,
        decision: "PUBLISH",
      });
      setSelectedVersionIds([]);
      queryClient.invalidateQueries({ queryKey: ["faculty-questions"] });
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      setFormSuccess(`Published ${targetIds.length} question(s) to live Assessments.`);
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Bulk publish failed.");
    } finally {
      setIsBulkPublishing(false);
    }
  };

  const displayedQuestions = unpublishedDisplayed;

  const handleOpenCreateAssessment = () => {
    const defaultTrack = trackFilter === "ALL" ? "NEET_UG" : trackFilter;
    const pubIds = questions
      .filter(
        (q) =>
          q.currentVersion.examTrack === defaultTrack &&
          q.currentVersion.reviewStatus === "PUBLISHED",
      )
      .slice(0, assmtNeededCount)
      .map((q) => q.currentVersion.id);
    setAssmtTrack(defaultTrack);
    setSelectedQuestionVersionIds(pubIds);
    setAssmtTitle(
      defaultTrack === "IMAT"
        ? "IMAT Faculty Custom Assessment"
        : "NEET-UG Faculty Custom Assessment",
    );
    setAssmtError(null);
    setShowCreateAssessment(true);
  };

  const handleCreateAssessmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssmtError(null);
    if (selectedQuestionVersionIds.length === 0) {
      setAssmtError("Select at least one PUBLISHED question for this track.");
      return;
    }
    setIsCreatingAssmt(true);
    try {
      const created = await apiClient.createAssessment({
        title: assmtTitle.trim(),
        examTrack: assmtTrack,
        examYear: 2026,
        assessmentType: assmtType,
        durationMinutes: assmtDuration,
        questionVersionIds: selectedQuestionVersionIds,
      });
      setShowCreateAssessment(false);
      queryClient.invalidateQueries({ queryKey: ["assessments"] });
      setFormSuccess(
        `Assessment "${created.title}" published (${created.questionCount} questions, ${created.maxMarks} marks) and available in the Assessments tab.`,
      );
    } catch (err: unknown) {
      setAssmtError(err instanceof Error ? err.message : "Failed to publish assessment.");
    } finally {
      setIsCreatingAssmt(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-purple-700 mb-2">
              <KeyRound className="h-4 w-4" />
              Phase 3 &bull; Question Bank Governance &amp; AI Drafting
            </div>
            <h1 className="text-2xl font-black text-slate-900">
              Faculty Question Authoring &amp; Review Studio
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Create immutable question revisions with confidential answer keys, or draft &amp;
              review questions via Groq AI.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenCreateAssessment}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white transition-colors shadow-xs"
            >
              <ClipboardList className="h-4 w-4 text-emerald-400" /> Publish Assessment
            </button>
            <button
              type="button"
              onClick={() => {
                resetAuthorForm();
                setAuthorMode("SINGLE");
                setActiveTab("AUTHOR");
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-900 transition-colors"
            >
              <PlusCircle className="h-4 w-4" /> New Manual Question
            </button>
            <button
              type="button"
              onClick={() => {
                resetAuthorForm();
                setAuthorMode("BULK");
                setActiveTab("AUTHOR");
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 transition-colors"
            >
              <Layers className="h-4 w-4" /> Bulk Add (Up to 50 Qs)
            </button>
            <button
              type="button"
              onClick={() => setShowAIGenerator(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-xs"
            >
              <Sparkles className="h-4 w-4" /> AI Question Generator
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("BANK")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              activeTab === "BANK"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            Question Bank ({questions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("AUTHOR")}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              activeTab === "AUTHOR"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {revisionQuestionId ? "Edit New Revision" : "Manual Editor"}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("AI_QUEUE")}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              activeTab === "AI_QUEUE"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            AI Review Queue
            {pendingReviews.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-white text-[10px]">
                {pendingReviews.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {formSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          {formSuccess}
        </div>
      )}

      {/* TAB 1: QUESTION BANK LIST */}
      {activeTab === "BANK" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 bg-white p-3 rounded-xl border border-slate-200 w-fit">
              <Layers className="h-4 w-4 text-slate-400" />
              {(["ALL", "NEET_UG", "IMAT"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTrackFilter(t)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    trackFilter === t
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {t === "ALL" ? "All Tracks" : t}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2 bg-white px-3.5 py-2.5 rounded-xl border border-slate-200">
              <label
                htmlFor="qbank-count-input"
                className="text-xs font-bold text-slate-700 whitespace-nowrap"
              >
                No. of Qs Needed:
              </label>
              <input
                id="qbank-count-input"
                type="number"
                min={1}
                max={500}
                placeholder={`All (${questions.length})`}
                value={questionLimit}
                onChange={(e) => setQuestionLimit(e.target.value)}
                className="w-24 px-2.5 py-1 rounded-lg border border-slate-300 text-xs font-bold text-slate-900"
              />
              {questionLimit && (
                <button
                  type="button"
                  onClick={() => setQuestionLimit("")}
                  className="text-[11px] font-bold text-slate-500 hover:text-slate-900"
                >
                  All
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black text-slate-800">
                Selected: {selectedVersionIds.length}
              </span>
              <label
                htmlFor="qbank-bulk-publish-count"
                className="text-xs font-bold text-slate-700 ml-2"
              >
                Publish How Many:
              </label>
              <input
                id="qbank-bulk-publish-count"
                type="number"
                min={1}
                max={50}
                value={bulkPublishTarget}
                onChange={(e) =>
                  setBulkPublishTarget(Math.max(1, Math.min(50, Number(e.target.value) || 1)))
                }
                className="w-16 px-2 py-1 rounded-lg border border-slate-300 text-xs font-black text-center"
              />
              <button
                type="button"
                onClick={() => {
                  const unpublished = displayedQuestions
                    .filter((q) => q.currentVersion.reviewStatus !== "PUBLISHED")
                    .slice(0, bulkPublishTarget)
                    .map((q) => q.currentVersion.id);
                  setSelectedVersionIds(
                    unpublished.length > 0
                      ? unpublished
                      : displayedQuestions
                          .slice(0, Math.min(50, bulkPublishTarget))
                          .map((q) => q.currentVersion.id),
                  );
                }}
                className="px-3 py-1 rounded-lg text-xs font-bold bg-slate-900 text-white hover:bg-slate-800"
              >
                Select {bulkPublishTarget}
              </button>
              {selectedVersionIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedVersionIds([])}
                  className="text-xs font-bold text-slate-500 hover:text-slate-900"
                >
                  Clear
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={isBulkPublishing || selectedVersionIds.length === 0}
              onClick={handleBulkPublishSelected}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40"
            >
              <FileCheck className="h-3.5 w-3.5" />
              {isBulkPublishing
                ? "Publishing..."
                : `Bulk Publish Selected (${selectedVersionIds.length})`}
            </button>
          </div>

          {isLoading ? (
            <div className="h-40 bg-white rounded-2xl border border-slate-200 animate-pulse" />
          ) : (
            <div className="space-y-4">
              {displayedQuestions.map((q) => {
                const v = q.currentVersion;
                const isNeet = v.examTrack === "NEET_UG";
                const isChecked = selectedVersionIds.includes(v.id);

                return (
                  <div
                    key={q.id}
                    className={`bg-white rounded-2xl border p-6 shadow-xs space-y-4 ${
                      isChecked ? "border-emerald-400 ring-1 ring-emerald-200" : "border-slate-200"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            setSelectedVersionIds((prev) =>
                              e.target.checked
                                ? prev.length < 50
                                  ? [...prev, v.id]
                                  : prev
                                : prev.filter((id) => id !== v.id),
                            );
                          }}
                          aria-label={`Select question ${q.id}`}
                          className="h-4 w-4 text-emerald-600 rounded cursor-pointer"
                        />
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-xs font-black border ${
                            isNeet
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-blue-50 text-blue-800 border-blue-200"
                          }`}
                        >
                          {v.examTrack} ({v.options.length} Options)
                        </span>
                        <span className="px-2 py-0.5 rounded text-xs font-black bg-slate-100 text-slate-800">
                          v{v.versionNumber} ({q.versionsCount} total)
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-bold border ${
                            v.reviewStatus === "PUBLISHED"
                              ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                              : v.reviewStatus === "APPROVED"
                                ? "bg-blue-50 text-blue-800 border-blue-200"
                                : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {v.reviewStatus}
                        </span>
                        <span className="text-xs text-slate-500 font-semibold">
                          {v.sectionCode} &bull; {v.difficulty}
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1 text-xs font-bold text-purple-800 bg-purple-50 px-2.5 py-0.5 rounded-full border border-purple-200">
                        <KeyRound className="h-3.5 w-3.5" /> Key: {v.correctOptionKey}
                      </span>
                    </div>

                    <p className="text-sm font-bold text-slate-900 leading-relaxed">
                      {v.questionText}
                    </p>

                    {v.diagramDataUrl && (
                      <img
                        src={v.diagramDataUrl}
                        alt={v.diagramAltText || "Question diagram"}
                        className="max-h-48 rounded-xl border border-slate-200 object-contain"
                      />
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {v.options.map((opt) => (
                        <div
                          key={opt.id}
                          className={`p-2.5 rounded-xl border text-xs flex items-center justify-between ${
                            opt.isCorrect
                              ? "bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold"
                              : "bg-slate-50 border-slate-200 text-slate-700"
                          }`}
                        >
                          <span>
                            <strong className="mr-1.5">{opt.optionKey}.</strong>
                            {opt.optionText}
                          </span>
                          {opt.isCorrect && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                        </div>
                      ))}
                    </div>

                    <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-[11px] text-slate-500">
                        Source: {v.sourceReference || "Faculty Authored"}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openForRevision(q)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
                        >
                          <GitBranch className="h-3.5 w-3.5" /> New Revision
                        </button>
                        {v.reviewStatus === "DRAFT" && (
                          <button
                            type="button"
                            onClick={() => handleReviewAction(v.id, "SUBMIT_FOR_REVIEW")}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-amber-600 hover:bg-amber-700"
                          >
                            <Send className="h-3.5 w-3.5" /> Submit for Review
                          </button>
                        )}
                        {v.reviewStatus === "IN_REVIEW" && (
                          <button
                            type="button"
                            onClick={() => handleReviewAction(v.id, "APPROVE")}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-blue-600 hover:bg-blue-700"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                        )}
                        {(v.reviewStatus === "APPROVED" || v.reviewStatus === "IN_REVIEW") && (
                          <button
                            type="button"
                            onClick={() => handleReviewAction(v.id, "PUBLISH")}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700"
                          >
                            <FileCheck className="h-3.5 w-3.5" /> Publish
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MANUAL QUESTION AUTHORING EDITOR (SINGLE OR BULK UP TO 50) */}
      {activeTab === "AUTHOR" && (
        <div className="space-y-4">
          {!revisionQuestionId && (
            <div className="inline-flex items-center gap-1.5 bg-white p-1.5 rounded-xl border border-slate-200">
              <button
                type="button"
                onClick={() => setAuthorMode("SINGLE")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                  authorMode === "SINGLE"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Single Question
              </button>
              <button
                type="button"
                onClick={() => setAuthorMode("BULK")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold ${
                  authorMode === "BULK"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                Bulk Add (Up to 50 Qs)
              </button>
            </div>
          )}

          {authorMode === "BULK" && !revisionQuestionId ? (
            <BulkQuestionComposer
              defaultTrack={trackFilter === "ALL" ? "NEET_UG" : trackFilter}
              onSaved={(result) => {
                queryClient.invalidateQueries({ queryKey: ["faculty-questions"] });
                queryClient.invalidateQueries({ queryKey: ["assessments"] });
                setFormSuccess(
                  `Added ${result.createdCount} question(s): ${result.publishedCount} Published, ${result.draftCount} saved as Draft.`,
                );
                setActiveTab("BANK");
              }}
              onCancel={() => setActiveTab("BANK")}
            />
          ) : (
            <form
              onSubmit={handleAuthorSubmit}
              className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <h2 className="text-lg font-black text-slate-900">
                  {revisionQuestionId
                    ? "Author Immutable New Version Revision"
                    : "Manual Question Authoring Editor"}
                </h2>
                {revisionQuestionId && (
                  <button
                    type="button"
                    onClick={resetAuthorForm}
                    className="text-xs font-bold text-slate-500 hover:text-slate-900"
                  >
                    Switch to New Question
                  </button>
                )}
              </div>

              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Examination Track
                  </label>
                  <select
                    value={examTrack}
                    onChange={(e) => handleTrackSwitch(e.target.value as ExamTrackCode)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    <option value="NEET_UG">NEET-UG (4 Options A–D)</option>
                    <option value="IMAT">IMAT (5 Options A–E)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Section</label>
                  <select
                    value={sectionCode}
                    onChange={(e) => setSectionCode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold bg-white"
                  >
                    {sectionOptions.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
                  >
                    <option value="EASY">EASY</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HARD">HARD</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Syllabus Topic Tag (Connects to Analytics Revision Intelligence)
                </label>
                <select
                  value={syllabusNodeId}
                  onChange={(e) => setSyllabusNodeId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                >
                  <option value="">-- Section-Level General --</option>
                  {syllabusUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Question Stem (Supports LaTeX notation e.g. \Delta G = \Delta H - T\Delta S) *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="Enter complete clinical or scientific question prompt..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Diagram Asset Uploader */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Diagram / Figure Asset (Optional)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer">
                    <ImageIcon className="h-4 w-4 text-slate-500" />
                    Attach Diagram Image
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleDiagramUpload}
                      className="sr-only"
                    />
                  </label>
                  {diagramDataUrl && (
                    <button
                      type="button"
                      onClick={() => setDiagramDataUrl(null)}
                      className="text-xs font-bold text-red-600 hover:underline"
                    >
                      Remove Diagram
                    </button>
                  )}
                </div>
                {diagramDataUrl && (
                  <img
                    src={diagramDataUrl}
                    alt="Diagram preview"
                    className="mt-3 max-h-40 rounded-xl border border-slate-200 object-contain"
                  />
                )}
              </div>

              {/* Options + Confidential Correct Answer Selector */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">
                    Answer Options &amp; Confidential Key ({optionKeys.length} Required for{" "}
                    {examTrack})
                  </label>
                  <span className="text-[11px] font-bold text-purple-700">
                    Select radio button for correct answer
                  </span>
                </div>

                {optionKeys.map((key) => (
                  <div key={key} className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="correctOptionKey"
                      checked={correctOptionKey === key}
                      onChange={() => setCorrectOptionKey(key)}
                      aria-label={`Mark Option ${key} as correct`}
                      className="h-4 w-4 text-emerald-600 cursor-pointer"
                    />
                    <span className="h-8 w-8 rounded-lg bg-slate-100 border border-slate-300 text-xs font-black flex items-center justify-center shrink-0">
                      {key}
                    </span>
                    <input
                      type="text"
                      required
                      value={optionTexts[key]}
                      onChange={(e) =>
                        setOptionTexts((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                      placeholder={`Enter Option ${key} text...`}
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Academic Explanation / Rationale *
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={15}
                  value={explanation}
                  onChange={(e) => setExplanation(e.target.value)}
                  placeholder="Explain why the correct answer is right and why key distractors are incorrect..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Official Source Reference (Optional)
                </label>
                <input
                  type="text"
                  value={sourceReference}
                  onChange={(e) => setSourceReference(e.target.value)}
                  placeholder="e.g., NCERT Class 12 Biology Ch. 6 / MUR Decree 1005"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={publishImmediately}
                  onChange={(e) => setPublishImmediately(e.target.checked)}
                  className="h-4 w-4 text-emerald-600 rounded"
                />
                <div className="text-xs">
                  <span className="font-bold text-emerald-950 block">
                    Publish immediately to {examTrack} Assessments
                  </span>
                  <span className="text-[11px] text-emerald-800">
                    Uncheck to keep as DRAFT for internal faculty review before releasing to
                    students.
                  </span>
                </div>
              </label>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab("BANK")}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isSaving
                    ? "Saving..."
                    : revisionQuestionId
                      ? publishImmediately
                        ? "Save & Publish Revision"
                        : "Save New Immutable Revision"
                      : publishImmediately
                        ? "Save & Publish to Assessments"
                        : "Save Question (v1 Draft)"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* TAB 3: AI FACULTY REVIEW QUEUE */}
      {activeTab === "AI_QUEUE" && (
        <AIFacultyReviewQueue onOpenGenerator={() => setShowAIGenerator(true)} />
      )}

      {showAIGenerator && (
        <AIQuestionGeneratorModal
          defaultTrack={trackFilter === "ALL" ? "NEET_UG" : trackFilter}
          onGenerated={() => {
            setShowAIGenerator(false);
            queryClient.invalidateQueries({ queryKey: ["ai-pending-reviews"] });
            setActiveTab("AI_QUEUE");
          }}
          onClose={() => setShowAIGenerator(false)}
        />
      )}

      {showCreateAssessment && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-emerald-400" />
                <h2 className="text-base font-black">
                  Publish Custom Assessment from Question Bank
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateAssessment(false)}
                className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssessmentSubmit} className="p-6 overflow-y-auto space-y-4">
              {assmtError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {assmtError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Track</label>
                  <select
                    value={assmtTrack}
                    onChange={(e) => {
                      const next = e.target.value as ExamTrackCode;
                      setAssmtTrack(next);
                      const matching = questions
                        .filter(
                          (q) =>
                            q.currentVersion.examTrack === next &&
                            q.currentVersion.reviewStatus === "PUBLISHED",
                        )
                        .slice(0, assmtNeededCount)
                        .map((q) => q.currentVersion.id);
                      setSelectedQuestionVersionIds(matching);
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
                    value={assmtType}
                    onChange={(e) => setAssmtType(e.target.value as AssessmentType)}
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
                    max={180}
                    value={assmtNeededCount}
                    onChange={(e) => {
                      const n = Math.max(1, Number(e.target.value) || 1);
                      setAssmtNeededCount(n);
                      const matching = questions
                        .filter(
                          (q) =>
                            q.currentVersion.examTrack === assmtTrack &&
                            q.currentVersion.reviewStatus === "PUBLISHED",
                        )
                        .slice(0, n)
                        .map((q) => q.currentVersion.id);
                      setSelectedQuestionVersionIds(matching);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Duration (mins)
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={assmtDuration}
                    onChange={(e) => setAssmtDuration(Number(e.target.value) || 20)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Assessment Title *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={assmtTitle}
                  onChange={(e) => setAssmtTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-700">
                    Select Published {assmtTrack} Questions ({selectedQuestionVersionIds.length}{" "}
                    selected)
                  </label>
                </div>
                <div className="max-h-56 overflow-y-auto space-y-2 border border-slate-200 rounded-xl p-3 bg-slate-50">
                  {questions
                    .filter(
                      (q) =>
                        q.currentVersion.examTrack === assmtTrack &&
                        q.currentVersion.reviewStatus === "PUBLISHED",
                    )
                    .map((q) => {
                      const v = q.currentVersion;
                      const checked = selectedQuestionVersionIds.includes(v.id);
                      return (
                        <label
                          key={v.id}
                          className="flex items-start gap-2.5 p-2.5 rounded-lg bg-white border border-slate-200 cursor-pointer text-xs"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedQuestionVersionIds((prev) =>
                                e.target.checked
                                  ? [...prev, v.id]
                                  : prev.filter((id) => id !== v.id),
                              );
                            }}
                            className="mt-0.5 h-4 w-4 text-emerald-600 rounded"
                          />
                          <div className="min-w-0">
                            <div className="font-bold text-slate-800">
                              {v.sectionCode}
                              {v.syllabusNodeTitle ? ` • ${v.syllabusNodeTitle}` : ""}
                            </div>
                            <p className="text-slate-600 line-clamp-2 mt-0.5">{v.questionText}</p>
                          </div>
                        </label>
                      );
                    })}
                  {questions.filter(
                    (q) =>
                      q.currentVersion.examTrack === assmtTrack &&
                      q.currentVersion.reviewStatus === "PUBLISHED",
                  ).length === 0 && (
                    <p className="text-xs text-slate-500 text-center py-4">
                      No PUBLISHED questions in {assmtTrack} yet. Publish at least one question
                      first.
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateAssessment(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingAssmt || selectedQuestionVersionIds.length === 0}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {isCreatingAssmt ? "Publishing..." : "Publish to Assessments"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
