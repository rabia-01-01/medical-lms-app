import React from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { Eye, X } from "lucide-react";
import { SidebarNav } from "./Navbar";
import { useAuth } from "../../shared/context/AuthContext";

export const LearnerLayout: React.FC = () => {
  const { isImpersonating, user, userRole, stopSeeAs } = useAuth();
  const navigate = useNavigate();

  const handleExitSeeAs = () => {
    stopSeeAs();
    navigate("/admin");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 antialiased lg:pl-64 flex flex-col">
      <SidebarNav />
      {isImpersonating && user && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
          <div className="flex items-center gap-2 font-semibold">
            <Eye className="h-4 w-4 text-amber-700 shrink-0" />
            <span>
              Viewing as <strong>{user.fullName || user.email}</strong>{" "}
              <span className="px-1.5 py-0.5 rounded bg-amber-100 border border-amber-200 text-[10px] font-black uppercase ml-1">
                {userRole}
              </span>{" "}
              <span className="text-amber-700">({user.email})</span>
            </span>
          </div>
          <button
            type="button"
            onClick={handleExitSeeAs}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-900 hover:bg-amber-950 text-white font-bold text-[11px] transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Exit View As
          </button>
        </div>
      )}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div>
            <span className="font-semibold text-slate-700">Sultanat-e-Italia Medica</span> &copy;{" "}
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
