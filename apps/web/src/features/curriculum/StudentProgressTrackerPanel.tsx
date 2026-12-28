import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { ExamTrackCode } from "@MedPrep/api-contracts";
import { apiClient } from "../../shared/api/client";
import { Users, CheckCircle2, BookOpen, ChevronDown, ChevronUp, Award, Clock } from "lucide-react";

interface StudentProgressTrackerPanelProps {
  examTrack: ExamTrackCode;
}

export const StudentProgressTrackerPanel: React.FC<StudentProgressTrackerPanelProps> = ({
  examTrack,
}) => {
  const isNeet = examTrack === "NEET_UG";
  const [expandedProfileIds, setExpandedProfileIds] = useState<Record<string, boolean>>({});
  const [searchTerm, setSearchTerm] = useState("");

  const { data: summaries = [], isLoading } = useQuery({
    queryKey: ["student-progress-summaries", examTrack],
    queryFn: () => apiClient.getStudentProgressSummaries(examTrack),
  });

  const filtered = summaries.filter(
    (s) =>
      !searchTerm.trim() ||
      s.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.email.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const toggleExpand = (id: string) => {
    setExpandedProfileIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <div
            className={`inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider mb-1 ${
              isNeet ? "text-emerald-700" : "text-blue-700"
            }`}
          >
            <Users className="h-4 w-4" />
            Student Learning Progress Tracker &bull; {examTrack}
          </div>
          <h2 className="text-xl font-black text-slate-900">
            Completed Chapters &amp; Topics by Student
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Live syllabus mastery tracking whenever students mark chapters or topics complete.
          </p>
        </div>

        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search student name or email..."
          className="px-3 py-2 rounded-xl border border-slate-300 text-xs w-full sm:w-64"
        />
      </div>

      {isLoading ? (
        <div className="h-32 rounded-xl bg-slate-100 animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="p-8 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
          No students have recorded topic completions for {examTrack} yet.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((stu) => {
            const isExpanded = expandedProfileIds[stu.profileId] ?? false;
            return (
              <div
                key={`${stu.profileId}-${stu.examTrack}`}
                className="rounded-xl border border-slate-200 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(stu.profileId)}
                  className="w-full p-4 bg-slate-50/70 hover:bg-slate-100/70 flex flex-col md:flex-row md:items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-9 w-9 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${
                        isNeet ? "bg-emerald-100 text-emerald-800" : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {(stu.fullName || "S")[0].toUpperCase()}
                    </div>
                    <div>
                      <div className="text-sm font-black text-slate-900">{stu.fullName}</div>
                      <div className="text-[11px] text-slate-500">{stu.email}</div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs">
                      <span className="text-slate-500">Chapters Active/Done: </span>
                      <strong className="text-slate-900">
                        {stu.chaptersInProgressCount} / {stu.totalChaptersInTrack}
                      </strong>
                      {stu.chaptersCompletedCount > 0 && (
                        <span className="ml-1.5 text-emerald-700 font-bold">
                          ({stu.chaptersCompletedCount} full)
                        </span>
                      )}
                    </div>

                    <div className="px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs">
                      <span className="text-emerald-800">Topics Completed: </span>
                      <strong className="text-emerald-900">
                        {stu.topicsCompletedCount} / {stu.totalTopicsInTrack} (
                        {stu.completionPercent}
                        %)
                      </strong>
                    </div>

                    {stu.topicsInProgressCount > 0 && (
                      <div className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-[11px] font-bold text-amber-800 inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {stu.topicsInProgressCount} In Progress
                      </div>
                    )}

                    <span className="text-slate-400">
                      {isExpanded ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </div>
                </button>

                {isExpanded && (
                  <div className="p-4 bg-white border-t border-slate-200 space-y-3">
                    {stu.completedChapters.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="font-bold text-slate-700 flex items-center gap-1">
                          <Award className="h-3.5 w-3.5 text-amber-500" /> Fully Completed Chapters:
                        </span>
                        {stu.completedChapters.map((chap) => (
                          <span
                            key={chap}
                            className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px]"
                          >
                            {chap}
                          </span>
                        ))}
                      </div>
                    )}

                    <div>
                      <div className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1">
                        <BookOpen className="h-3.5 w-3.5" /> Completed Topics History (
                        {stu.completedTopics.length})
                      </div>
                      {stu.completedTopics.length === 0 ? (
                        <p className="text-xs text-slate-500">No topics marked completed yet.</p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {stu.completedTopics.map((item) => (
                            <div
                              key={item.syllabusNodeId}
                              className="p-2.5 rounded-xl bg-emerald-50/40 border border-emerald-200 flex items-start gap-2 text-xs"
                            >
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900">{item.topicTitle}</div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {item.subjectName} &bull; {item.chapterTitle}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
