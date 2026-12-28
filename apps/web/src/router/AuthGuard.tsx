import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { Clock, ShieldAlert } from "lucide-react";
import { useAuth } from "../shared/context/AuthContext";

export const AuthGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthenticated, isAdmin, isImpersonating, isLoading, logout, stopSeeAs, refreshIdentity } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-600 font-medium text-sm">Loading Sultanat-e-Italia Medica session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Block unapproved or suspended non-admin users from accessing resources, courses, batches & assessments
  if (!isAdmin && (user?.status === "PENDING" || user?.status === "SUSPENDED")) {
    const isPending = user.status === "PENDING";
    return (
      <div className="min-h-screen bg-white flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-lg shadow-slate-200/60 space-y-3">
          <div
            className={`mx-auto h-12 w-12 rounded-2xl flex items-center justify-center ${isPending ? "bg-amber-50 text-amber-600" : "bg-rose-50 text-rose-600"
              }`}
          >
            {isPending ? <Clock className="h-6 w-6" /> : <ShieldAlert className="h-6 w-6" />}
          </div>
          <h1 className="text-base font-bold text-slate-900">
            {isPending ? "Pending Administrator Approval" : "Account Suspended"}
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            {isPending
              ? `Your account (${user.email}) is enrolled and awaiting Administrator approval. You can access resources, courses, batches, and assessments once an Admin approves your account.`
              : `Your account (${user.email}) has been suspended. Please contact an Administrator.`}
          </p>
          <div className="grid grid-cols-2 gap-2 pt-2">
            {isImpersonating ? (
              <button
                type="button"
                onClick={stopSeeAs}
                className="py-2 px-3 rounded-xl text-xs font-semibold text-white bg-amber-800 hover:bg-amber-900 cursor-pointer"
              >
                Exit View As
              </button>
            ) : (
              <button
                type="button"
                onClick={() => refreshIdentity()}
                className="py-2 px-3 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#6D5DF6] to-[#8B5CF6] hover:from-[#5D4CE6] hover:to-[#7B4BE6] cursor-pointer"
              >
                Refresh Status
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="py-2 px-3 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
