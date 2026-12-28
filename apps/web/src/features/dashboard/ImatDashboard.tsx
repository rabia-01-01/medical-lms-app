import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../shared/context/AuthContext";
import { IMAT_SYLLABUS_PACKAGE } from "../curriculum/syllabusData";
import { SubjectCurriculumViewer } from "../curriculum/SubjectCurriculumViewer";
import { StudentProgressTrackerPanel } from "../curriculum/StudentProgressTrackerPanel";
import {
  Globe,
  Calendar,
  Clock,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  Compass,
  FileCheck,
} from "lucide-react";

export const ImatDashboard: React.FC = () => {
  const { user, userRole, canUploadResources, activeExamAccess, availableTracks, setActiveTrack } =
    useAuth();
  const isDualTrackUser = availableTracks.length > 1;
  const isStaff = canUploadResources;

  return (
    <div className="space-y-6">
      {/* Switcher if user has access to both */}
      {isDualTrackUser && (
        <div className="bg-blue-900 text-white rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center font-bold text-blue-300">
              <Globe className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-blue-200 font-semibold uppercase tracking-wider">
                Active View: IMAT
              </div>
              <p className="text-xs text-blue-100">
                You are also enrolled in the NEET-UG Indian medical track.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTrack("NEET_UG")}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-white text-blue-950 hover:bg-blue-50 transition-colors shadow-xs"
          >
            Switch to NEET-UG Dashboard &rarr;
          </button>
        </div>
      )}

      {/* IMAT Master Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-100 text-blue-800">
                <Globe className="h-3.5 w-3.5" />
                IMAT 2026/27 European Track
              </span>
              <span className="text-xs text-slate-500 font-semibold flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" /> Target Cycle:{" "}
                {activeExamAccess?.examYear || 2026}/2027
              </span>
              <span className="text-xs text-blue-700 font-semibold bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                MUR Ministerial Decree No. 1005 (Attachment A)
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              IMAT Preparation Dashboard
            </h1>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Welcome back,{" "}
              <span className="font-bold text-slate-900">{user?.fullName || "Aspirant"}</span>.
              Targeting English-taught Medicine & Surgery (LM-41) and Dentistry (LM-46) in Italy
              (Milan, Rome Sapienza, Pavia, Bologna, Padova, Naples Federico II). All 35 sections
              across the 5 discrete exam domains conform directly to the Italian Ministry of
              University and Research.
            </p>
          </div>

          {/* IMAT Blueprint Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 border border-slate-200 p-3 rounded-2xl shrink-0">
            <div className="p-2 text-center bg-white rounded-xl border border-slate-100 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Max Marks
              </div>
              <div className="text-xl font-black text-slate-900 mt-0.5">
                {IMAT_SYLLABUS_PACKAGE.totalMarks}
              </div>
            </div>
            <div className="p-2 text-center bg-white rounded-xl border border-slate-100 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Questions
              </div>
              <div className="text-xl font-black text-slate-900 mt-0.5">
                {IMAT_SYLLABUS_PACKAGE.totalQuestions}
              </div>
            </div>
            <div className="p-2 text-center bg-white rounded-xl border border-slate-100 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Marking
              </div>
              <div className="text-xl font-black text-blue-700 mt-0.5">+1.5 / -0.4</div>
            </div>
            <div className="p-2 text-center bg-white rounded-xl border border-slate-100 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Duration
              </div>
              <div className="text-xl font-black text-slate-900 mt-0.5">
                {IMAT_SYLLABUS_PACKAGE.durationMinutes}m
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Faculty/Admin Student Progress Tracker replaces self-study tracker */}
      {isStaff && <StudentProgressTrackerPanel examTrack="IMAT" />}

      {userRole === "CONSULTANT_AGENT" && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-amber-800">
              Consultant Agent Referral Portal
            </div>
            <div className="text-sm font-black text-slate-900 mt-1">
              Share your Referral Reference:{" "}
              <span className="font-mono text-blue-700">{user?.referralCode || "APEX2026"}</span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Direct IMAT aspirants to{" "}
              <code>{`/growth?ref=${encodeURIComponent(user?.referralCode || "APEX2026")}`}</code>{" "}
              for instant referral savings.
            </p>
          </div>
          <Link
            to={`/growth?ref=${encodeURIComponent(user?.referralCode || "APEX2026")}`}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
          >
            Open Plans &amp; Offers &rarr;
          </Link>
        </div>
      )}

      {/* Official Syllabus Sections & Interactive Material/Topic Explorer */}
      <SubjectCurriculumViewer syllabusPackage={IMAT_SYLLABUS_PACKAGE} />

      {/* IMAT Action Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/assessments"
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-blue-300 hover:shadow-sm transition-all group flex flex-col justify-between"
        >
          <div>
            <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <Clock className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">IMAT Full Simulation Test</h3>
            <p className="text-xs text-slate-600 mt-1">
              60 questions, 5 options per question, 100 minutes timer with official MUR scoring
              (+1.5 / -0.4 / 0).
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center text-xs font-bold text-blue-600">
            Launch Simulation <ArrowRight className="h-3.5 w-3.5 ml-1" />
          </div>
        </Link>

        <Link
          to="/curriculum"
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-blue-300 hover:shadow-sm transition-all group flex flex-col justify-between"
        >
          <div>
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <BookOpen className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">MUR Decree Syllabus Explorer</h3>
            <p className="text-xs text-slate-600 mt-1">
              35 Sections across Reading, Logic, Biology, Chemistry, and Physics & Mathematics.
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center text-xs font-bold text-emerald-600">
            Explore Full Tree <ArrowRight className="h-3.5 w-3.5 ml-1" />
          </div>
        </Link>

        <Link
          to="/analytics"
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-blue-300 hover:shadow-sm transition-all group flex flex-col justify-between"
        >
          <div>
            <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <Compass className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Section Benchmark Analytics</h3>
            <p className="text-xs text-slate-600 mt-1">
              Assess score trends against Italian public medical university historical admission
              cutoffs.
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center text-xs font-bold text-amber-600">
            View Analytics <ArrowRight className="h-3.5 w-3.5 ml-1" />
          </div>
        </Link>
      </div>

      {/* Footer Conformance Notice */}
      <div className="bg-blue-50/60 border border-blue-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-blue-950">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-blue-700 shrink-0" />
          <span>
            IMAT 2026/27 Engine Active: 60 Questions (5 options) &bull; 35 Sections Loaded &bull;
            Italian MUR Decree No. 1005 Conformance.
          </span>
        </div>
        <span className="font-bold inline-flex items-center gap-1 text-blue-800">
          <FileCheck className="h-3.5 w-3.5" /> Source: Attachment A (MUR Decree No. 1005)
        </span>
      </div>
    </div>
  );
};
