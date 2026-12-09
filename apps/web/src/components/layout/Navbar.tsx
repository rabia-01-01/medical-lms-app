import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../shared/context/AuthContext";
import {
  Activity,
  LogOut,
  ArrowRightLeft,
  BookOpen,
  CheckCircle,
  BarChart3,
  Shield,
  Globe,
  FileText,
  KeyRound,
} from "lucide-react";

export const Navbar: React.FC = () => {
  const {
    user,
    userRole,
    canUploadResources,
    activeTrack,
    activeExamAccess,
    availableTracks,
    setActiveTrack,
    logout,
  } = useAuth();
  const location = useLocation();

  const isDualTrackUser = availableTracks.length > 1;

  const toggleTrack = () => {
    if (!isDualTrackUser) return;
    const nextTrack = activeTrack === "NEET_UG" ? "IMAT" : "NEET_UG";
    setActiveTrack(nextTrack);
  };

  const navLinks = [
    { label: "Dashboard", path: "/dashboard", icon: Activity },
    { label: "Syllabus", path: "/curriculum", icon: BookOpen },
    { label: "Resources", path: "/resources", icon: FileText },
    { label: "Assessments", path: "/assessments", icon: CheckCircle },
    { label: "Analytics", path: "/analytics", icon: BarChart3 },
    ...(canUploadResources
      ? [{ label: "Question Bank", path: "/faculty/questions", icon: KeyRound }]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <div className="flex items-center gap-8">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <img
              src="/logo.jpg"
              alt="MedPrep Logo"
              className="h-9 w-9 rounded-lg object-cover border border-amber-200 bg-white shadow-sm"
            />
            <span className="text-xl font-extrabold tracking-tight text-slate-900">
              Med<span className="text-emerald-600">Prep</span>
            </span>
          </Link>

          {/* Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const isActive = location.pathname === link.path;
              return (
                <Link
                  key={link.path}
                  to={link.path}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                    isActive
                      ? "text-emerald-700 bg-emerald-50 font-semibold"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {link.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Action Bar */}
        <div className="flex items-center gap-3">
          {/* Active Track Badge or Switcher */}
          {activeTrack && (
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
              {isDualTrackUser ? (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveTrack("NEET_UG")}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all ${
                      activeTrack === "NEET_UG"
                        ? "bg-emerald-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    NEET-UG
                  </button>
                  <button
                    type="button"
                    onClick={toggleTrack}
                    title="Switch between NEET-UG and IMAT dashboards"
                    className="p-1 hover:bg-slate-200 rounded text-slate-500 hover:text-slate-900 transition-colors"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTrack("IMAT")}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all ${
                      activeTrack === "IMAT"
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    IMAT
                  </button>
                </>
              ) : activeTrack === "NEET_UG" ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-black rounded-md bg-emerald-600 text-white shadow-xs">
                  <Activity className="h-3 w-3" />
                  NEET-UG {activeExamAccess?.examYear || 2026}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-black rounded-md bg-blue-600 text-white shadow-xs">
                  <Globe className="h-3 w-3" />
                  IMAT {activeExamAccess?.examYear || 2026}/27
                </span>
              )}
            </div>
          )}

          {/* User profile & Logout */}
          <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-semibold text-slate-900 leading-tight">
                {user?.fullName || user?.email || "Student"}
              </div>
              <div className="text-[11px] text-slate-500 flex items-center justify-end gap-1">
                <Shield className="h-3 w-3 text-emerald-600" />
                {userRole === "PLATFORM_ADMIN" || userRole === "INSTITUTE_ADMIN"
                  ? "Admin Portal"
                  : userRole === "FACULTY"
                    ? "Faculty Portal"
                    : user?.memberships.length
                      ? "Enrolled Institute"
                      : "Independent"}
              </div>
            </div>

            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
