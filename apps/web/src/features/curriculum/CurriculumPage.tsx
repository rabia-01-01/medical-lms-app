import React from "react";
import { useAuth } from "../../shared/context/AuthContext";
import { NEET_SYLLABUS_PACKAGE, IMAT_SYLLABUS_PACKAGE } from "./syllabusData";
import { SubjectCurriculumViewer } from "./SubjectCurriculumViewer";
import { StudentProgressTrackerPanel } from "./StudentProgressTrackerPanel";
import { BookOpen, ShieldCheck, FileCheck } from "lucide-react";

export const CurriculumPage: React.FC = () => {
  const { activeTrack, canUploadResources } = useAuth();
  const isNeet = activeTrack === "NEET_UG";
  const syllabusPackage = isNeet ? NEET_SYLLABUS_PACKAGE : IMAT_SYLLABUS_PACKAGE;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-700 mb-2">
          <BookOpen className="h-4 w-4" />
          Official Syllabus Taxonomy Explorer
        </div>
        <h1 className="text-2xl font-black text-slate-900">{syllabusPackage.title}</h1>
        <p className="text-sm text-slate-600 mt-1">
          {isNeet
            ? "Authoritative 50-Unit syllabus taxonomy across Physics, Chemistry, and Biology (Botany & Zoology) structured according to the latest NTA NEET (UG) 2026 / NMC UGMEB bulletin."
            : "Authoritative 35-Section syllabus taxonomy across Reading Skills, Logical Reasoning, Biology, Chemistry, and Physics & Mathematics aligned with Italian Ministry of University and Research (MUR) standards."}
        </p>
      </div>

      {/* Interactive Subject, Unit/Section, and Topic Explorer */}
      <SubjectCurriculumViewer syllabusPackage={syllabusPackage} />

      {canUploadResources && <StudentProgressTrackerPanel examTrack={activeTrack || "NEET_UG"} />}

      <div className="bg-slate-100 rounded-xl p-4 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>
            {isNeet
              ? "All 50 units & 300+ topics mapped against NMC Undergraduate Medical Education Board 2026 guidelines."
              : "All 35 sections & 150+ topics aligned with Italian Ministerial Decree No. 1005 (Attachment A)."}
          </span>
        </div>
        <span className="font-bold text-slate-800 inline-flex items-center gap-1">
          <FileCheck className="h-3.5 w-3.5" /> {syllabusPackage.officialReference}
        </span>
      </div>
    </div>
  );
};
