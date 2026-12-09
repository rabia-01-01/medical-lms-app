import React from "react";
import { Outlet } from "react-router-dom";
import { Navbar } from "./Navbar";

export const LearnerLayout: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-900 antialiased">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div>
            <span className="font-semibold text-slate-700">MedPrep</span> &copy;{" "}
            {new Date().getFullYear()} — Dual-Track Medical Entrance Preparation Platform.
          </div>
          <div className="flex gap-4 text-slate-500">
            <span>NEET-UG Track (NTA / NMC 2026)</span>
            <span>&bull;</span>
            <span>IMAT Track (MUR / CINECA 2026/27)</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
