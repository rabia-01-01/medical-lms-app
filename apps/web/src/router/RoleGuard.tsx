import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../shared/context/AuthContext";
import type { ClientUserRole } from "../shared/api/client";
import { ShieldAlert, ArrowLeft } from "lucide-react";

interface RoleGuardProps {
  allowedRoles: ClientUserRole[];
  children: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({ allowedRoles, children }) => {
  const { userRole, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <div className="h-8 w-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!allowedRoles.includes(userRole)) {
    return (
      <div className="bg-white rounded-2xl border border-red-200 p-10 text-center max-w-lg mx-auto my-10 shadow-xs space-y-4">
        <div className="h-12 w-12 rounded-xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-black text-slate-900">
          Faculty &amp; Admin Access Required (403)
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          Confidential question authoring, answer keys, and AI draft review queues are strictly
          restricted to Faculty and Academic Administrators.
        </p>
        <Link
          to="/dashboard"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Return to Dashboard
        </Link>
      </div>
    );
  }

  return <>{children}</>;
};
