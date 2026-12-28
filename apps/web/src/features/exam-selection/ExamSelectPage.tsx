import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../shared/context/AuthContext";
import {
  Activity,
  Globe,
  Sparkles,
  Check,
  ArrowRight,
  ShieldCheck,
  HelpCircle,
} from "lucide-react";

export const ExamSelectPage: React.FC = () => {
  const { selectTrack, isLoading } = useAuth();
  const navigate = useNavigate();

  const [selectedTrack, setSelectedTrack] = useState<"NEET_UG" | "IMAT" | "BOTH">("NEET_UG");
  const [examYear, setExamYear] = useState<number>(2026);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleEnroll = async () => {
    setErrorMsg(null);
    try {
      await selectTrack(selectedTrack, examYear);
      navigate("/dashboard");
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Failed to enroll in selected track.");
      }
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto w-full">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold mb-3">
            <Sparkles className="h-3.5 w-3.5" />
            Phase 1 • Track Enrollment
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight sm:text-4xl">
            Choose Your Medical Entrance Track
          </h1>
          <p className="mt-3 max-w-2xl mx-auto text-base text-slate-600">
            Sultanat-e-Italia Medica provides dedicated syllabus taxonomies, exam-engine blueprints, and scoring
            logic strictly conforming to official regulatory mandates.
          </p>
        </div>

        {errorMsg && (
          <div className="mb-6 p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {errorMsg}
          </div>
        )}

        {/* Track Selection Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* NEET-UG Card */}
          <div
            onClick={() => setSelectedTrack("NEET_UG")}
            className={`cursor-pointer rounded-2xl p-6 border-2 transition-all duration-200 flex flex-col justify-between ${
              selectedTrack === "NEET_UG"
                ? "border-emerald-600 bg-white ring-4 ring-emerald-100 shadow-md"
                : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs"
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="h-12 w-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                  <Activity className="h-6 w-6" />
                </div>
                {selectedTrack === "NEET_UG" && (
                  <span className="flex items-center justify-center h-6 w-6 rounded-full bg-emerald-600 text-white">
                    <Check className="h-4 w-4" />
                  </span>
                )}
              </div>
              <h2 className="text-xl font-bold text-slate-900">NEET-UG Track</h2>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 mt-1">
                India (NTA / NMC)
              </p>
              <p className="text-sm text-slate-600 mt-3">
                For MBBS / BDS aspirants targeting AIIMS, JIPMER, and top medical colleges in India.
              </p>

              <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span className="text-slate-500">Format:</span>
                  <span className="font-semibold text-slate-800">180 Questions (4 Options)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Scoring:</span>
                  <span className="font-semibold text-slate-800">+4 Correct / -1 Incorrect</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Max Marks:</span>
                  <span className="font-semibold text-slate-800">720 Marks (180 mins)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Subjects:</span>
                  <span className="font-semibold text-slate-800">Physics, Chemistry, Biology</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-1.5 text-xs text-emerald-700 font-semibold">
              <ShieldCheck className="h-4 w-4" />
              NMC 2026 Core Blueprint
            </div>
          </div>

          {/* IMAT Card */}
          <div
            onClick={() => setSelectedTrack("IMAT")}
            className={`cursor-pointer rounded-2xl p-6 border-2 transition-all duration-200 flex flex-col justify-between ${
              selectedTrack === "IMAT"
                ? "border-blue-600 bg-white ring-4 ring-blue-100 shadow-md"
                : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs"
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="h-12 w-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
                  <Globe className="h-6 w-6" />
                </div>
                {selectedTrack === "IMAT" && (
                  <span className="flex items-center justify-center h-6 w-6 rounded-full bg-blue-600 text-white">
                    <Check className="h-4 w-4" />
                  </span>
                )}
              </div>
              <h2 className="text-xl font-bold text-slate-900">IMAT Track</h2>
              <p className="text-xs font-semibold uppercase tracking-wider text-blue-700 mt-1">
                Italy / EU (MUR / CINECA)
              </p>
              <p className="text-sm text-slate-600 mt-3">
                For English-taught Medical Degrees in Italy (Milan, Rome, Pavia, Bologna, Padova).
              </p>

              <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span className="text-slate-500">Format:</span>
                  <span className="font-semibold text-slate-800">60 Questions (5 Options)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Scoring:</span>
                  <span className="font-semibold text-slate-800">
                    +1.5 Correct / -0.4 Incorrect
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Max Marks:</span>
                  <span className="font-semibold text-slate-800">90 Marks (100 mins)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Sections:</span>
                  <span className="font-semibold text-slate-800">5 Discrete Sections</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-1.5 text-xs text-blue-700 font-semibold">
              <ShieldCheck className="h-4 w-4" />
              Decree No. 1005 Conformance
            </div>
          </div>

          {/* Dual-Track (Both) Card */}
          <div
            onClick={() => setSelectedTrack("BOTH")}
            className={`cursor-pointer rounded-2xl p-6 border-2 transition-all duration-200 flex flex-col justify-between ${
              selectedTrack === "BOTH"
                ? "border-purple-600 bg-white ring-4 ring-purple-100 shadow-md"
                : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs"
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="h-12 w-12 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
                  <Sparkles className="h-6 w-6" />
                </div>
                {selectedTrack === "BOTH" && (
                  <span className="flex items-center justify-center h-6 w-6 rounded-full bg-purple-600 text-white">
                    <Check className="h-4 w-4" />
                  </span>
                )}
              </div>
              <h2 className="text-xl font-bold text-slate-900">Dual Track (Both)</h2>
              <p className="text-xs font-semibold uppercase tracking-wider text-purple-700 mt-1">
                India + Italy Preparation
              </p>
              <p className="text-sm text-slate-600 mt-3">
                Full access to both NEET-UG and IMAT with segregated dashboards and analytics.
              </p>

              <div className="mt-4 pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span className="text-slate-500">Dashboards:</span>
                  <span className="font-semibold text-purple-700">100% Isolated</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Switcher:</span>
                  <span className="font-semibold text-slate-800">One-Click Toggle</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Progress:</span>
                  <span className="font-semibold text-slate-800">Decoupled Records</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Coverage:</span>
                  <span className="font-semibold text-slate-800">Complete Syllabi</span>
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center gap-1.5 text-xs text-purple-700 font-semibold">
              <ShieldCheck className="h-4 w-4" />
              Dual Admission Pathway
            </div>
          </div>
        </div>

        {/* Exam Year & Confirmation */}
        <div className="mt-8 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label htmlFor="year-select" className="text-sm font-semibold text-slate-700">
              Examination Target Cycle:
            </label>
            <select
              id="year-select"
              value={examYear}
              onChange={(e) => setExamYear(Number(e.target.value))}
              className="bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg px-3 py-1.5 focus:ring-emerald-500 focus:border-emerald-500 font-medium"
            >
              <option value={2026}>2026 Cycle (Current Reference)</option>
              <option value={2027}>2027 Cycle (Early Preparation)</option>
            </select>
          </div>

          <button
            type="button"
            disabled={isLoading}
            onClick={handleEnroll}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors shadow-sm disabled:opacity-50"
          >
            {isLoading ? (
              "Configuring Access..."
            ) : (
              <>
                Confirm & Enter Dashboard
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>

        <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <HelpCircle className="h-3.5 w-3.5" />
          You can modify your target cycle or add complementary tracks at any time from your
          profile.
        </div>
      </div>
    </div>
  );
};
