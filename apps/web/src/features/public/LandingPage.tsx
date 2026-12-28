import React from "react";
import { Link } from "react-router-dom";
import { Activity, Globe, CheckCircle2, ArrowRight, ShieldCheck, Zap } from "lucide-react";

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col justify-between">
      {/* Top Navigation */}
      <header className="border-b border-slate-100 bg-white sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo.jpg"
              alt="Sultanat-e-Italia Medica Logo"
              className="h-9 w-9 rounded-lg object-cover border border-amber-200 bg-white shadow-sm"
            />
            <span className="text-xl font-extrabold tracking-tight text-slate-900">
              Sultanat-e-Italia <span className="text-emerald-600">Medica</span>
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              to="/login"
              className="text-sm font-semibold text-slate-700 hover:text-slate-900 transition-colors"
            >
              Sign In
            </Link>
            <Link
              to="/register"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors shadow-xs"
            >
              Get Started
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1">
        <section className="pt-20 pb-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold mb-6">
            <ShieldCheck className="h-4 w-4" />
            Official 2026/27 Regulatory Blueprints Verified
          </div>
          <h1 className="text-4xl sm:text-6xl font-black text-slate-900 tracking-tight leading-tight sm:leading-none">
            Dedicated Preparation for <span className="text-emerald-600">NEET-UG</span> &{" "}
            <span className="text-blue-600">IMAT</span> Aspirants
          </h1>
          <p className="mt-6 text-lg sm:text-xl text-slate-600 max-w-3xl mx-auto">
            A specialized dual-track medical entrance platform engineered with precision scoring
            algorithms, official regulatory syllabi, and rigorous question banks.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to="/register"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl text-base font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm"
            >
              Start Free Preparation <ArrowRight className="h-5 w-5" />
            </Link>
            <Link
              to="/login"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl text-base font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
            >
              Log in to Dashboard
            </Link>
          </div>
        </section>

        {/* Dual Track Comparison */}
        <section className="py-12 bg-slate-50 border-y border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Two Distinct Examinations. Zero Compromises.
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Syllabi, scoring mechanisms, and mock test interfaces remain 100% segregated.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* NEET-UG */}
              <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-xs">
                <div className="flex items-center gap-3 mb-4">
                  <div className="h-10 w-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                    <Activity className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">NEET-UG (India)</h3>
                    <p className="text-xs font-semibold text-emerald-700">
                      NTA / NMC 2026 Core Reference
                    </p>
                  </div>
                </div>
                <ul className="space-y-3 text-sm text-slate-600 mt-6">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>180 Compulsory Questions</strong> (Physics 45, Chemistry 45, Biology
                      90).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>4 Options per Question</strong> with official +4 correct / -1
                      incorrect marking.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Maximum 720 Marks</strong> across a 180-minute exam window.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>NMC dropped-question adjudication algorithms pre-built.</span>
                  </li>
                </ul>
              </div>

              {/* IMAT */}
              <div className="bg-white rounded-2xl p-6 sm:p-8 border border-slate-200 shadow-xs">
                <div className="flex items-center gap-3 mb-4">
                  <div className="h-10 w-10 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                    <Globe className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-bold text-slate-900">IMAT (Italy & EU)</h3>
                    <p className="text-xs font-semibold text-blue-700">
                      MUR Decree No. 1005 Conformance
                    </p>
                  </div>
                </div>
                <ul className="space-y-3 text-sm text-slate-600 mt-6">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>60 Questions</strong> across 5 discrete, specialized sections.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>5 Options per Question</strong> with +1.5 correct / -0.4 incorrect
                      marking.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                    <span>
                      <strong>Maximum 90.0 Marks</strong> across a 100-minute timed exam.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-blue-600 shrink-0 mt-0.5" />
                    <span>Separate Reading Skills (4 Qs) & Logical Reasoning (5 Qs).</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-4">
                <Zap className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">AI-Powered Study Assistant</h3>
              <p className="text-xs text-slate-600 mt-2">
                Server-side Groq LLM integration providing contextual explanations and academic
                revision grounded in syllabus standards.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Regulatory Integrity</h3>
              <p className="text-xs text-slate-600 mt-2">
                Scoring rules, section boundaries, and option counts reflect authoritative NTA and
                MUR guidelines with zero approximations.
              </p>
            </div>

            <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs">
              <div className="h-10 w-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center mb-4">
                <Activity className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Dual-Track Architecture</h3>
              <p className="text-xs text-slate-600 mt-2">
                Seamlessly prepare for Indian and Italian medical colleges with separate progress
                tracking and instant track switching.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-slate-50 py-8 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <span className="font-bold text-slate-800">Sultanat-e-Italia Medica</span> &copy;{" "}
            {new Date().getFullYear()} — Specialized Medical Entrance Examination Platform.
          </div>
          <div className="flex gap-4">
            <span>NEET-UG (National Eligibility cum Entrance Test)</span>
            <span>&bull;</span>
            <span>IMAT (International Medical Admissions Test)</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
