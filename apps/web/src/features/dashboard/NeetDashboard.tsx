import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../shared/context/AuthContext";
import { NEET_SYLLABUS_PACKAGE } from "../curriculum/syllabusData";
import { SubjectCurriculumViewer } from "../curriculum/SubjectCurriculumViewer";
import { StudentProgressTrackerPanel } from "../curriculum/StudentProgressTrackerPanel";
import {
  Activity,
  Calendar,
  Clock,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  Target,
  FileCheck,
} from "lucide-react";

export const NeetDashboard: React.FC = () => {
  const { user, userRole, canUploadResources, activeExamAccess, availableTracks, setActiveTrack } =
    useAuth();
  const isDualTrackUser = availableTracks.length > 1;
  const isStaff = canUploadResources;

  return (
    <div className="space-y-6">
      {/* Switcher if user has access to both */}
      {isDualTrackUser && (
        <div className="bg-emerald-900 text-white rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center font-bold text-emerald-300">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-emerald-200 font-semibold uppercase tracking-wider">
                Active View: NEET-UG
              </div>
              <p className="text-xs text-emerald-100">
                You are also enrolled in the IMAT European track.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTrack("IMAT")}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-white text-emerald-950 hover:bg-emerald-50 transition-colors shadow-xs"
          >
            Switch to IMAT Dashboard &rarr;
          </button>
        </div>
      )}

      {/* NEET-UG Master Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800">
                <Activity className="h-3.5 w-3.5" />
                NEET-UG 2026 Core Track
              </span>
              <span className="text-xs text-slate-500 font-semibold flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" /> Target Cycle:{" "}
                {activeExamAccess?.examYear || 2026}
              </span>
              <span className="text-xs text-emerald-700 font-semibold bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                NTA / NMC UGMEB Regulatory Baseline
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              NEET-UG Preparation Dashboard
            </h1>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Welcome back,{" "}
              <span className="font-bold text-slate-900">{user?.fullName || "Aspirant"}</span>.
              Targeting MBBS/BDS admissions in AIIMS, JIPMER, and top medical colleges in India. All
              50 units (Physics 20, Chemistry 20, Biology 10), test engines, and marking schemes
              strictly conform to the official NTA NEET (UG) 2026 bulletin.
            </p>
          </div>

          {/* NEET Blueprint Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 border border-slate-200 p-3 rounded-2xl shrink-0">
            <div className="p-2 text-center bg-white rounded-xl border border-slate-100 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Max Marks
              </div>
              <div className="text-xl font-black text-slate-900 mt-0.5">
                {NEET_SYLLABUS_PACKAGE.totalMarks}
              </div>
            </div>
            <div className="p-2 text-center bg-white rounded-xl border border-slate-100 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Questions
              </div>
              <div className="text-xl font-black text-slate-900 mt-0.5">
                {NEET_SYLLABUS_PACKAGE.totalQuestions}
              </div>
            </div>
            <div className="p-2 text-center bg-white rounded-xl border border-slate-100 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Marking
              </div>
              <div className="text-xl font-black text-emerald-700 mt-0.5">+4 / -1</div>
            </div>
            <div className="p-2 text-center bg-white rounded-xl border border-slate-100 shadow-2xs">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Duration
              </div>
              <div className="text-xl font-black text-slate-900 mt-0.5">
                {NEET_SYLLABUS_PACKAGE.durationMinutes}m
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Faculty/Admin Student Progress Tracker replaces self-study tracker */}
      {isStaff && <StudentProgressTrackerPanel examTrack="NEET_UG" />}

      {userRole === "CONSULTANT_AGENT" && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-amber-800">
              Consultant Agent Referral Portal
            </div>
            <div className="text-sm font-black text-slate-900 mt-1">
              Share your Referral Reference:{" "}
              <span className="font-mono text-emerald-700">{user?.referralCode || "APEX2026"}</span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Direct aspirants to{" "}
              <code>{`/growth?ref=${encodeURIComponent(user?.referralCode || "APEX2026")}`}</code>{" "}
              to unlock referral discounts at checkout.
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

      {/* Official Syllabus Units & Interactive Material/Topic Explorer */}
      <SubjectCurriculumViewer syllabusPackage={NEET_SYLLABUS_PACKAGE} />

      {/* NEET Action Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/assessments"
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-300 hover:shadow-sm transition-all group flex flex-col justify-between"
        >
          <div>
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <Clock className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">NEET Full-Length Mock Test</h3>
            <p className="text-xs text-slate-600 mt-1">
              180 questions, 720 marks, 180 minutes timer with official NTA question palette and
              adjudication.
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center text-xs font-bold text-emerald-600">
            Launch Simulation <ArrowRight className="h-3.5 w-3.5 ml-1" />
          </div>
        </Link>

        <Link
          to="/curriculum"
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-300 hover:shadow-sm transition-all group flex flex-col justify-between"
        >
          <div>
            <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <BookOpen className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Official NMC Syllabus Tree</h3>
            <p className="text-xs text-slate-600 mt-1">
              50 Units across Physics (20), Chemistry (20), and Biology (10) with topic completion
              tracking.
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center text-xs font-bold text-blue-600">
            Explore Full Tree <ArrowRight className="h-3.5 w-3.5 ml-1" />
          </div>
        </Link>

        <Link
          to="/analytics"
          className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs hover:border-emerald-300 hover:shadow-sm transition-all group flex flex-col justify-between"
        >
          <div>
            <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
              <Target className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">High-Yield Diagnostics</h3>
            <p className="text-xs text-slate-600 mt-1">
              Detect weak units in Botany, Zoology, Mechanics, and Organic Chemistry with tailored
              practice sets.
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center text-xs font-bold text-purple-600">
            View Analytics <ArrowRight className="h-3.5 w-3.5 ml-1" />
          </div>
        </Link>
      </div>

      {/* Footer Conformance Notice */}
      <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-950">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>
            NEET-UG 2026 Engine Active: 180 Questions (4 options) &bull; 50 Units Loaded &bull;
            Dropped Question Adjudication Supported.
          </span>
        </div>
        <span className="font-bold inline-flex items-center gap-1 text-emerald-800">
          <FileCheck className="h-3.5 w-3.5" /> Source: NEET_syllabus.pdf (NMC UGMEB)
        </span>
      </div>
    </div>
  );
};
