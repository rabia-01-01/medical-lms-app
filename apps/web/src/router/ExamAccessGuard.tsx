import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../shared/context/AuthContext";

export const ExamAccessGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { hasExamAccess, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-600 font-medium text-sm">Verifying examination track...</p>
        </div>
      </div>
    );
  }

  if (!hasExamAccess) {
    return <Navigate to="/onboarding/exam-select" state={{ from: location }} replace />;
  }

  return <>{children}</>;
};
