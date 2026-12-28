import React, { useState, useMemo, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ExamSyllabusPackage, ExamSubjectView, SyllabusUnitOrSection } from "./syllabusData";
import type {
  ProgressStatus,
  ResourceMetadataDto,
  SignedUrlResponseDto,
} from "@MedPrep/api-contracts";
import { apiClient } from "../../shared/api/client";
import { useAuth } from "../../shared/context/AuthContext";
import { UploadResourceModal } from "../resources/UploadResourceModal";
import { SecureResourceViewer } from "../resources/SecureResourceViewer";
import {
  BookOpen,
  Search,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Award,
  Layers,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Filter,
  PlusCircle,
  ExternalLink,
  Trash2,
} from "lucide-react";
import { Link } from "react-router-dom";

interface SubjectCurriculumViewerProps {
  syllabusPackage: ExamSyllabusPackage;
}

const NEXT_STATUS: Record<ProgressStatus, ProgressStatus> = {
  NOT_STARTED: "IN_PROGRESS",
  IN_PROGRESS: "COMPLETED",
  COMPLETED: "NOT_STARTED",
};

const STATUS_BADGE: Record<ProgressStatus, { label: string; badgeClass: string }> = {
  NOT_STARTED: {
    label: "Not Started",
    badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
  },
  IN_PROGRESS: {
    label: "In Progress",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
  },
  COMPLETED: {
    label: "Completed",
    badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300",
  },
};

export const SubjectCurriculumViewer: React.FC<SubjectCurriculumViewerProps> = ({
  syllabusPackage,
}) => {
  const { examTrack, subjects } = syllabusPackage;
  const isNeet = examTrack === "NEET_UG";
  const { userRole, canUploadResources } = useAuth();
  const isStudent = userRole === "STUDENT";
  const queryClient = useQueryClient();

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(() => subjects[0]?.id || "");
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Track-specific topic progress state synchronized with /api/v1/learning/progress (Students only)
  const [topicStatuses, setTopicStatuses] = useState<Record<string, ProgressStatus>>({});
  const [savingTopicId, setSavingTopicId] = useState<string | null>(null);

  // Chapter & Topic study materials state
  const [uploadTarget, setUploadTarget] = useState<{
    nodeId: string;
    nodeTitle: string;
  } | null>(null);
  const [activeMaterial, setActiveMaterial] = useState<{
    resource: ResourceMetadataDto;
    access: SignedUrlResponseDto;
  } | null>(null);
  const [loadingMaterialId, setLoadingMaterialId] = useState<string | null>(null);
  const [materialError, setMaterialError] = useState<string | null>(null);

  const { data: trackResources = [] } = useQuery({
    queryKey: ["resources", examTrack],
    queryFn: () => apiClient.getResources({ examTrack }),
  });

  const resourcesByNodeId = useMemo(() => {
    const map = new Map<string, ResourceMetadataDto[]>();
    for (const r of trackResources) {
      if (!r.syllabusNodeId) continue;
      const list = map.get(r.syllabusNodeId) || [];
      list.push(r);
      map.set(r.syllabusNodeId, list);
    }
    return map;
  }, [trackResources]);

  useEffect(() => {
    if (!isStudent) {
      setTopicStatuses({});
      return;
    }
    let cancelled = false;
    apiClient
      .getLearningProgress()
      .then((records) => {
        if (cancelled) return;
        const map: Record<string, ProgressStatus> = {};
        for (const r of records) {
          map[r.syllabusNodeId] = r.status;
        }
        setTopicStatuses(map);
      })
      .catch((err) => {
        console.warn("Could not load backend learning progress:", err);
      });

    return () => {
      cancelled = true;
    };
  }, [examTrack, isStudent]);

  const cycleTopicStatus = async (
    topicId: string,
    chapterId: string,
    chapterTitle: string,
    topicTitle: string,
  ) => {
    if (!isStudent) return;
    const current: ProgressStatus = topicStatuses[topicId] || "NOT_STARTED";
    const next: ProgressStatus = NEXT_STATUS[current];

    setTopicStatuses((prev) => ({ ...prev, [topicId]: next }));
    setSavingTopicId(topicId);

    try {
      await apiClient.updateTopicProgress(topicId, next, {
        examTrack,
        subjectName: selectedSubject?.name,
        chapterId,
        chapterTitle,
        topicTitle,
      });
      queryClient.invalidateQueries({ queryKey: ["student-progress-summaries"] });
    } catch (err) {
      console.error("Failed to persist topic progress:", err);
      setTopicStatuses((prev) => ({ ...prev, [topicId]: current }));
    } finally {
      setSavingTopicId(null);
    }
  };

  const handleOpenMaterial = async (resourceId: string) => {
    setMaterialError(null);
    setLoadingMaterialId(resourceId);
    try {
      const payload = await apiClient.getResourceSignedAccess(resourceId);
      setActiveMaterial(payload);
    } catch (err: unknown) {
      setMaterialError(err instanceof Error ? err.message : "Could not open study material.");
    } finally {
      setLoadingMaterialId(null);
    }
  };

  const handleDeleteMaterial = async (resourceId: string) => {
    setMaterialError(null);
    try {
      await apiClient.deleteResource(resourceId);
      queryClient.invalidateQueries({ queryKey: ["resources"] });
    } catch (err: unknown) {
      setMaterialError(err instanceof Error ? err.message : "Could not delete study material.");
    }
  };

  const selectedSubject: ExamSubjectView = useMemo(() => {
    return subjects.find((s) => s.id === selectedSubjectId) || subjects[0];
  }, [subjects, selectedSubjectId]);

  // Open first 3 units by default
  const [expandedUnitIds, setExpandedUnitIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    if (subjects[0]?.units) {
      subjects[0].units.forEach((u, idx) => {
        if (idx < 3) initial[u.id] = true;
      });
    }
    return initial;
  });

  const toggleUnit = (unitId: string) => {
    setExpandedUnitIds((prev) => ({
      ...prev,
      [unitId]: !prev[unitId],
    }));
  };

  const filteredUnits = useMemo(() => {
    if (!selectedSubject) return [];

    let list = selectedSubject.units;

    if (selectedSubCategory !== "ALL") {
      list = list.filter((u) => u.subCategory === selectedSubCategory);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      list = list
        .map((unit) => {
          const matchesTitle = unit.title.toLowerCase().includes(query);
          const matchingTopics = unit.topics.filter(
            (t) =>
              t.name.toLowerCase().includes(query) ||
              t.details?.some((d) => d.toLowerCase().includes(query)),
          );
          if (matchesTitle || matchingTopics.length > 0) {
            return {
              ...unit,
              topics: matchesTitle ? unit.topics : matchingTopics,
            };
          }
          return null;
        })
        .filter(Boolean) as SyllabusUnitOrSection[];
    }

    return list;
  }, [selectedSubject, selectedSubCategory, searchQuery]);

  // Calculate subject progress stats
  const { totalSubjectTopics, completedSubjectTopics, inProgressSubjectTopics, progressPercent } =
    useMemo(() => {
      if (!selectedSubject) {
        return {
          totalSubjectTopics: 0,
          completedSubjectTopics: 0,
          inProgressSubjectTopics: 0,
          progressPercent: 0,
        };
      }
      const allTopics = selectedSubject.units.flatMap((u) => u.topics);
      const total = allTopics.length;
      const completed = allTopics.filter((t) => topicStatuses[t.id] === "COMPLETED").length;
      const inProgress = allTopics.filter((t) => topicStatuses[t.id] === "IN_PROGRESS").length;
      const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
      return {
        totalSubjectTopics: total,
        completedSubjectTopics: completed,
        inProgressSubjectTopics: inProgress,
        progressPercent: percent,
      };
    }, [selectedSubject, topicStatuses]);

  const trackTheme = isNeet
    ? {
        borderActive: "border-emerald-600 ring-4 ring-emerald-50",
        badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
        pill: "bg-emerald-600 text-white",
        text: "text-emerald-700",
        progressBar: "bg-emerald-600",
        hover: "hover:border-emerald-300",
      }
    : {
        borderActive: "border-blue-600 ring-4 ring-blue-50",
        badge: "bg-blue-50 text-blue-800 border-blue-200",
        pill: "bg-blue-600 text-white",
        text: "text-blue-700",
        progressBar: "bg-blue-600",
        hover: "hover:border-blue-300",
      };

  return (
    <div className="space-y-6">
      {/* Subject Selector Cards */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2 text-sm font-black text-slate-800">
            <Layers className={`h-4 w-4 ${trackTheme.text}`} />
            Official Examination Subjects & Blueprints
          </div>
          <span className="text-xs text-slate-500 font-medium hidden sm:inline">
            Click any subject to inspect official syllabus nodes
          </span>
        </div>

        <div
          className={`grid gap-4 ${
            isNeet ? "grid-cols-1 md:grid-cols-3" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-5"
          }`}
        >
          {subjects.map((subject) => {
            const isSelected = subject.id === selectedSubjectId;
            return (
              <button
                key={subject.id}
                type="button"
                onClick={() => {
                  setSelectedSubjectId(subject.id);
                  setSelectedSubCategory("ALL");
                  setSearchQuery("");
                }}
                className={`text-left p-5 rounded-2xl border-2 transition-all duration-200 cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? `${trackTheme.borderActive} bg-white shadow-md`
                    : `border-slate-200 bg-white ${trackTheme.hover} hover:shadow-xs`
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span
                      className={`text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md border ${trackTheme.badge}`}
                    >
                      {subject.questionCount} Questions
                    </span>
                    <span className="text-xs font-black text-slate-900">{subject.marks} Marks</span>
                  </div>
                  <h3 className="text-base font-black text-slate-900 leading-snug">
                    {subject.name}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                    {subject.tagline}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold">
                  <span className="text-slate-500">
                    {subject.units.length} {isNeet ? "Units" : "Sections"} &bull;{" "}
                    {subject.weightagePercent}%
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      isSelected ? trackTheme.text : "text-slate-400"
                    }`}
                  >
                    {isSelected ? "Active View" : "Explore"} &rarr;
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dynamic Curriculum Panel for the Selected Subject */}
      {selectedSubject && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-6">
          {/* Header & Subject Progress Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className={`text-xs font-black uppercase tracking-wider ${trackTheme.text}`}>
                  {selectedSubject.name} Syllabus Breakdown
                </span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-xs text-slate-600 font-semibold">
                  {selectedSubject.units.length} {isNeet ? "Units" : "Sections"} &bull;{" "}
                  {totalSubjectTopics} Topics
                </span>
                <span className="text-slate-300">&bull;</span>
                <span className="text-xs text-slate-500 font-medium">
                  {selectedSubject.sourcePages}
                </span>
              </div>
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                {selectedSubject.name} — Detailed Taxonomy
              </h2>
              <p className="text-xs text-slate-600 mt-1">{selectedSubject.tagline}</p>
            </div>

            {/* Progress Badge (Students only) */}
            {isStudent ? (
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-xl min-w-[240px]">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-slate-700">My Study Progress</span>
                  <span className="font-extrabold text-slate-900">
                    {completedSubjectTopics} / {totalSubjectTopics} ({progressPercent}%)
                  </span>
                </div>
                <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                  <div
                    className={`h-2 rounded-full transition-all duration-300 ${trackTheme.progressBar}`}
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                {inProgressSubjectTopics > 0 && (
                  <div className="mt-1.5 text-[11px] font-semibold text-amber-700">
                    {inProgressSubjectTopics} topic(s) currently in progress
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl text-xs text-slate-600">
                <span className="font-bold text-slate-900 block">
                  Curriculum Materials Authoring
                </span>
                Expand any chapter to attach PDFs, notes, or DPPs directly to chapters or topics.
              </div>
            )}
          </div>

          {materialError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {materialError}
            </div>
          )}

          {/* Subcategory Pills & Search Filter */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-bold text-slate-500 mr-1 flex items-center gap-1">
                <Filter className="h-3.5 w-3.5" /> Filter:
              </span>
              <button
                type="button"
                onClick={() => setSelectedSubCategory("ALL")}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                  selectedSubCategory === "ALL"
                    ? `${trackTheme.pill} shadow-2xs`
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                All ({selectedSubject.units.length})
              </button>
              {selectedSubject.subCategories?.map((subCat) => {
                const count = selectedSubject.units.filter((u) => u.subCategory === subCat).length;
                return (
                  <button
                    key={subCat}
                    type="button"
                    onClick={() => setSelectedSubCategory(subCat)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                      selectedSubCategory === subCat
                        ? `${trackTheme.pill} shadow-2xs`
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {subCat} ({count})
                  </button>
                );
              })}
            </div>

            <div className="w-full sm:w-72">
              <div className="relative rounded-xl shadow-2xs">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Search className="h-4 w-4" />
                </div>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${selectedSubject.shortName} topics...`}
                  className="block w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-xl text-xs placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 bg-slate-50 font-medium"
                />
              </div>
            </div>
          </div>

          {/* Units / Sections List */}
          <div className="space-y-3.5">
            {filteredUnits.length === 0 ? (
              <div className="text-center py-10 bg-slate-50 rounded-xl border border-slate-200 text-slate-500 text-xs">
                No units or topics matching &ldquo;{searchQuery}&rdquo; found.
              </div>
            ) : (
              filteredUnits.map((unit) => {
                const isExpanded = expandedUnitIds[unit.id] ?? false;
                const completedInUnit = unit.topics.filter(
                  (t) => topicStatuses[t.id] === "COMPLETED",
                ).length;
                return (
                  <div
                    key={unit.id}
                    className="border border-slate-200 rounded-xl overflow-hidden hover:border-slate-300 transition-colors"
                  >
                    {/* Unit Accordion Header */}
                    <button
                      type="button"
                      onClick={() => toggleUnit(unit.id)}
                      className="w-full flex items-center justify-between p-4 bg-slate-50/80 hover:bg-slate-100/80 transition-colors text-left"
                    >
                      <div className="flex items-center gap-3">
                        <span className="h-8 w-8 rounded-lg bg-white border border-slate-300 text-slate-900 text-xs font-black flex items-center justify-center shrink-0 shadow-2xs">
                          {unit.unitNumber || "#"}
                        </span>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm font-black text-slate-900">{unit.title}</h4>
                            {unit.subCategory && (
                              <span className="text-[10px] font-bold text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-full">
                                {unit.subCategory}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                            <span>{unit.topics.length} Topics</span>
                            {isStudent && completedInUnit > 0 && (
                              <>
                                <span>&bull;</span>
                                <span className="text-emerald-700 font-bold">
                                  {completedInUnit} Completed
                                </span>
                              </>
                            )}
                            {(() => {
                              const unitMatsCount =
                                (resourcesByNodeId.get(unit.id)?.length || 0) +
                                unit.topics.reduce(
                                  (sum, t) => sum + (resourcesByNodeId.get(t.id)?.length || 0),
                                  0,
                                );
                              return unitMatsCount > 0 ? (
                                <>
                                  <span>&bull;</span>
                                  <span className="text-blue-700 font-bold">
                                    {unitMatsCount} Study Material{unitMatsCount > 1 ? "s" : ""}
                                  </span>
                                </>
                              ) : null;
                            })()}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 text-slate-400">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </div>
                    </button>

                    {/* Unit Topics Breakdown */}
                    {isExpanded && (
                      <div className="p-4 bg-white border-t border-slate-200 space-y-4">
                        {unit.assessmentTypes && unit.assessmentTypes.length > 0 && (
                          <div className="p-3 rounded-lg bg-blue-50/60 border border-blue-200 text-xs text-blue-900">
                            <span className="font-bold flex items-center gap-1.5 mb-1.5">
                              <FileText className="h-3.5 w-3.5 text-blue-700" />
                              Official Text Types Used For Assessment:
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {unit.assessmentTypes.map((type, idx) => (
                                <span
                                  key={idx}
                                  className="bg-white border border-blue-200 text-blue-800 px-2 py-0.5 rounded text-[11px] font-medium"
                                >
                                  {type}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                            <BookOpen className="h-3.5 w-3.5" />
                            {isStudent
                              ? "Topics Under This Unit (Click badge to mark completed & open study material):"
                              : "Topics & Attached Study Materials:"}
                          </div>
                          {canUploadResources && (
                            <button
                              type="button"
                              onClick={() =>
                                setUploadTarget({
                                  nodeId: unit.id,
                                  nodeTitle: `${selectedSubject.shortName} — ${unit.title}`,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold"
                            >
                              <PlusCircle className="h-3.5 w-3.5 text-emerald-400" />
                              Add Chapter Material
                            </button>
                          )}
                        </div>

                        {/* Chapter-Level Attached Study Materials */}
                        {(resourcesByNodeId.get(unit.id)?.length || 0) > 0 && (
                          <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2">
                            <div className="text-[11px] font-black text-emerald-900 uppercase tracking-wider">
                              Chapter Study Materials
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {resourcesByNodeId.get(unit.id)!.map((res) => (
                                <div
                                  key={res.id}
                                  className="inline-flex items-center gap-1.5 bg-white border border-emerald-200 rounded-lg px-2.5 py-1.5 text-xs shadow-2xs"
                                >
                                  <button
                                    type="button"
                                    disabled={loadingMaterialId === res.id}
                                    onClick={() => handleOpenMaterial(res.id)}
                                    className="inline-flex items-center gap-1.5 font-bold text-slate-800 hover:text-emerald-700"
                                  >
                                    <FileText className="h-3.5 w-3.5 text-emerald-600" />
                                    <span>{res.title}</span>
                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600">
                                      {res.resourceType}
                                    </span>
                                    <ExternalLink className="h-3 w-3 text-slate-400" />
                                  </button>
                                  {canUploadResources && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteMaterial(res.id)}
                                      title="Delete material"
                                      className="p-0.5 text-red-500 hover:text-red-700 ml-1"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {unit.topics.map((topic, idx) => {
                            const status: ProgressStatus = isStudent
                              ? topicStatuses[topic.id] || "NOT_STARTED"
                              : "NOT_STARTED";
                            const isDone = isStudent && status === "COMPLETED";
                            const isInProgress = isStudent && status === "IN_PROGRESS";
                            const badgeMeta = STATUS_BADGE[status];
                            const topicMaterials = resourcesByNodeId.get(topic.id) || [];

                            return (
                              <li
                                key={topic.id}
                                className={`flex flex-col justify-between p-3 rounded-xl border transition-all ${
                                  isDone
                                    ? "bg-emerald-50/40 border-emerald-300"
                                    : isInProgress
                                      ? "bg-amber-50/40 border-amber-300"
                                      : "bg-slate-50/60 border-slate-200 hover:border-slate-300"
                                }`}
                              >
                                <div>
                                  <div className="flex items-start gap-2.5">
                                    {isStudent && (
                                      <button
                                        type="button"
                                        disabled={savingTopicId === topic.id}
                                        onClick={() =>
                                          cycleTopicStatus(
                                            topic.id,
                                            unit.id,
                                            unit.title,
                                            topic.name,
                                          )
                                        }
                                        title="Cycle status: Not Started -> In Progress -> Completed"
                                        className={`mt-0.5 h-4 w-4 rounded flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                          isDone
                                            ? "bg-emerald-600 text-white"
                                            : isInProgress
                                              ? "bg-amber-500 text-white"
                                              : "border border-slate-300 hover:border-slate-400 bg-white"
                                        }`}
                                      >
                                        {isDone ? (
                                          <CheckCircle2 className="h-3.5 w-3.5" />
                                        ) : isInProgress ? (
                                          <Clock className="h-3 w-3" />
                                        ) : null}
                                      </button>
                                    )}
                                    <div className="flex-1">
                                      <div className="flex items-center gap-1.5">
                                        <span className="text-[11px] font-bold text-slate-400">
                                          {unit.unitNumber
                                            ? `${unit.unitNumber}.${idx + 1}`
                                            : idx + 1}
                                        </span>
                                        <span
                                          className={`text-xs font-bold leading-snug ${
                                            isDone
                                              ? "text-slate-500 line-through"
                                              : "text-slate-900"
                                          }`}
                                        >
                                          {topic.name}
                                        </span>
                                      </div>

                                      {topic.details && topic.details.length > 0 && (
                                        <ul className="mt-2 pl-3 border-l-2 border-slate-200 space-y-1">
                                          {topic.details.map((detail, dIdx) => (
                                            <li
                                              key={dIdx}
                                              className="text-[11px] text-slate-600 list-disc list-inside leading-relaxed"
                                            >
                                              {detail}
                                            </li>
                                          ))}
                                        </ul>
                                      )}

                                      {topicMaterials.length > 0 && (
                                        <div className="mt-2 space-y-1">
                                          {topicMaterials.map((mat) => (
                                            <div
                                              key={mat.id}
                                              className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-[11px]"
                                            >
                                              <button
                                                type="button"
                                                disabled={loadingMaterialId === mat.id}
                                                onClick={() => handleOpenMaterial(mat.id)}
                                                className="inline-flex items-center gap-1.5 font-bold text-emerald-700 hover:text-emerald-900 truncate text-left"
                                              >
                                                <BookOpen className="h-3 w-3 shrink-0" />
                                                <span className="truncate">{mat.title}</span>
                                                <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                                                  Study ({mat.resourceType})
                                                </span>
                                              </button>
                                              {canUploadResources && (
                                                <button
                                                  type="button"
                                                  onClick={() => handleDeleteMaterial(mat.id)}
                                                  title="Remove topic material"
                                                  className="text-red-500 hover:text-red-700 shrink-0"
                                                >
                                                  <Trash2 className="h-3 w-3" />
                                                </button>
                                              )}
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-1.5">
                                    {topic.isHighYield && !isDone && (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-800 bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                                        <Sparkles className="h-3 w-3 text-amber-600" /> High Yield
                                      </span>
                                    )}
                                    {canUploadResources && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setUploadTarget({
                                            nodeId: topic.id,
                                            nodeTitle: `${selectedSubject.shortName} — ${unit.title} -> ${topic.name}`,
                                          })
                                        }
                                        className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full"
                                      >
                                        <PlusCircle className="h-3 w-3" /> Add Material
                                      </button>
                                    )}
                                  </div>

                                  {isStudent && (
                                    <button
                                      type="button"
                                      disabled={savingTopicId === topic.id}
                                      onClick={() =>
                                        cycleTopicStatus(topic.id, unit.id, unit.title, topic.name)
                                      }
                                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border cursor-pointer transition-colors ${badgeMeta.badgeClass}`}
                                    >
                                      {badgeMeta.label}
                                    </button>
                                  )}
                                </div>
                              </li>
                            );
                          })}
                        </ul>

                        <div className="pt-2 flex items-center justify-between text-xs">
                          <span className="text-[11px] text-slate-500 flex items-center gap-1">
                            <Award className="h-3.5 w-3.5 text-amber-500" />
                            Official Node: {unit.title}
                          </span>
                          <Link
                            to="/resources"
                            className="font-bold text-slate-700 hover:text-emerald-700 inline-flex items-center gap-1 transition-colors"
                          >
                            View Resources for This Unit <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Upload Material Modal targeted to selected Chapter/Topic */}
      {uploadTarget && canUploadResources && (
        <UploadResourceModal
          defaultTrack={examTrack}
          defaultNodeId={uploadTarget.nodeId}
          defaultNodeTitle={uploadTarget.nodeTitle}
          onSuccess={() => {
            setUploadTarget(null);
            queryClient.invalidateQueries({ queryKey: ["resources"] });
          }}
          onClose={() => setUploadTarget(null)}
        />
      )}

      {/* Secure Watermarked Study Material Reader */}
      {activeMaterial && (
        <SecureResourceViewer
          resource={activeMaterial.resource}
          access={activeMaterial.access}
          isRefreshing={loadingMaterialId === activeMaterial.resource.id}
          onRefreshAccess={() => handleOpenMaterial(activeMaterial.resource.id)}
          onClose={() => setActiveMaterial(null)}
        />
      )}
    </div>
  );
};
