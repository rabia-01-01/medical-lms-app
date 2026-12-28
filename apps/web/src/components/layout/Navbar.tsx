import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../../shared/context/AuthContext";
import {
  CONSULTANCY_EVENT_NAME,
  getUnreadConsultantNotificationsCount,
} from "../../features/consultancy/consultancyStore";
import {
  Activity,
  Globe,
  BookOpen,
  FileText,
  CheckCircle,
  BarChart3,
  KeyRound,
  LogOut,
  Shield,
  ArrowRightLeft,
  Users,
  MessageSquare,
  Bot,
  CreditCard,
  TicketPercent,
  ShieldCheck,
  CalendarDays,
  Megaphone,
  Briefcase,
  Menu,
  X,
} from "lucide-react";

export const SidebarNav: React.FC = () => {
  const {
    user,
    userRole,
    canUploadResources,
    isAdmin,
    activeTrack,
    activeExamAccess,
    availableTracks,
    setActiveTrack,
    logout,
  } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadConsultancyCount, setUnreadConsultancyCount] = useState(() =>
    getUnreadConsultantNotificationsCount(),
  );

  useEffect(() => {
    const sync = () => setUnreadConsultancyCount(getUnreadConsultantNotificationsCount());
    window.addEventListener(CONSULTANCY_EVENT_NAME, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(CONSULTANCY_EVENT_NAME, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const isDualTrackUser = availableTracks.length > 1;

  const toggleTrack = () => {
    if (!isDualTrackUser) return;
    const nextTrack = activeTrack === "NEET_UG" ? "IMAT" : "NEET_UG";
    setActiveTrack(nextTrack);
  };

  const isConsultant = userRole === "CONSULTANT_AGENT";
  const isFaculty = userRole === "FACULTY";

  const navLinks = isConsultant
    ? [
        { label: "Dashboard", path: "/dashboard", icon: Activity },
        { label: "Consultancy", path: "/consultancy", icon: Briefcase },
        { label: "Announcements", path: "/announcements", icon: Megaphone },
        { label: "Calendar", path: "/calendar", icon: CalendarDays },
      ]
    : [
        { label: "Dashboard", path: "/dashboard", icon: Activity },
        { label: "Syllabus", path: "/curriculum", icon: BookOpen },
        { label: "Resources", path: "/resources", icon: FileText },
        { label: "Assessments", path: "/assessments", icon: CheckCircle },
        ...(!isAdmin && !isFaculty
          ? [
              { label: "Analytics", path: "/analytics", icon: BarChart3 },
              { label: "AI Tutor", path: "/tutor", icon: Bot },
            ]
          : []),
        { label: "Batches", path: "/batches", icon: Users },
        { label: "Calendar", path: "/calendar", icon: CalendarDays },
        { label: "Announcements", path: "/announcements", icon: Megaphone },
        { label: "Community", path: "/community", icon: MessageSquare },
        ...(userRole === "STUDENT" || isAdmin
          ? [{ label: "Consultancy", path: "/consultancy", icon: Briefcase }]
          : []),
        ...(!isFaculty ? [{ label: "Plans", path: "/growth", icon: CreditCard }] : []),
        ...(isAdmin ? [{ label: "Coupons", path: "/coupons", icon: TicketPercent }] : []),
        ...(isAdmin ? [{ label: "Admin", path: "/admin", icon: ShieldCheck }] : []),
        ...(canUploadResources
          ? [{ label: "Question Bank", path: "/faculty/questions", icon: KeyRound }]
          : []),
      ];

  const portalLabel =
    userRole === "PLATFORM_ADMIN" || userRole === "INSTITUTE_ADMIN"
      ? "Admin Portal"
      : userRole === "FACULTY"
        ? "Faculty Portal"
        : userRole === "CONSULTANT_AGENT"
          ? "Consultant Agent"
          : user?.memberships.length
            ? "Enrolled Institute"
            : "Independent Aspirant";

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      {/* Brand Header */}
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-100 shrink-0">
        <Link
          to="/dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5"
        >
          <img
            src="/logo.jpg"
            alt="Sultanat-e-Italia Medica Logo"
            className="h-9 w-9 rounded-lg object-cover border border-amber-200 bg-white shadow-sm"
          />
          <div>
            <span className="text-sm font-extrabold tracking-tight text-slate-900 block leading-tight">
              Sultanat-e-Italia <span className="text-emerald-600">Medica</span>
            </span>
            <span className="text-[10px] font-semibold text-slate-400 tracking-wider uppercase">
              NEET-UG &bull; IMAT
            </span>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navLinks.map((link) => {
          const Icon = link.icon;
          const isActive = location.pathname === link.path;
          return (
            <Link
              key={link.path}
              to={link.path}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive
                  ? "bg-emerald-50 text-emerald-800 font-bold border border-emerald-200 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${isActive ? "text-emerald-700" : "text-slate-400"}`}
              />
              <span className="truncate flex-1">{link.label}</span>
              {link.path === "/consultancy" &&
                (isConsultant || isAdmin) &&
                unreadConsultancyCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black leading-none shrink-0">
                    {unreadConsultancyCount}
                  </span>
                )}
            </Link>
          );
        })}
      </nav>

      {/* Bottom User Summary */}
      <div className="p-3 border-t border-slate-100 bg-slate-50/70 shrink-0 space-y-2">
        <div className="flex items-center gap-2.5 px-2">
          <div className="h-8 w-8 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center font-black text-xs shrink-0">
            {(user?.fullName || user?.email || "M")[0].toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-slate-900 truncate">
              {user?.fullName || user?.email || "Aspirant"}
            </div>
            <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
              <Shield className="h-3 w-3 text-emerald-600 shrink-0" />
              {portalLabel}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-red-700 hover:bg-red-50 border border-slate-200 bg-white transition-colors"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  const activeNavTitle =
    navLinks.find((n) => n.path === location.pathname)?.label || "Sultanat-e-Italia Medica Workspace";

  return (
    <>
      {/* Desktop Persistent Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 lg:w-64 lg:z-40">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Compact Top Utility Header */}
      <header className="sticky top-0 z-30 h-16 border-b border-slate-200 bg-white/95 backdrop-blur px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
            aria-label="Open navigation sidebar"
          >
            <Menu className="h-5 w-5" />
          </button>

          <Link to="/dashboard" className="lg:hidden flex items-center gap-2">
            <img
              src="/logo.jpg"
              alt="Sultanat-e-Italia Medica Logo"
              className="h-8 w-8 rounded-lg object-cover border border-amber-200 bg-white"
            />
          </Link>

          <div className="hidden sm:flex items-center gap-2 min-w-0">
            <span className="text-sm font-black text-slate-900 truncate">{activeNavTitle}</span>
            <span className="text-xs text-slate-400">&bull;</span>
            <span className="text-xs font-semibold text-slate-500">{portalLabel}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Active Track Badge or Switcher */}
          {activeTrack && (
            <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200">
              {isDualTrackUser ? (
                <>
                  <button
                    type="button"
                    onClick={() => setActiveTrack("NEET_UG")}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all whitespace-nowrap ${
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
                    title="Switch between NEET-UG and IMAT tracks"
                    className="p-1 hover:bg-slate-200 rounded text-slate-500 hover:text-slate-900 transition-colors"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTrack("IMAT")}
                    className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all whitespace-nowrap ${
                      activeTrack === "IMAT"
                        ? "bg-blue-600 text-white shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    IMAT
                  </button>
                </>
              ) : activeTrack === "NEET_UG" ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-black rounded-md bg-emerald-600 text-white shadow-xs whitespace-nowrap">
                  <Activity className="h-3 w-3" />
                  NEET-UG {activeExamAccess?.examYear || 2026}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-black rounded-md bg-blue-600 text-white shadow-xs whitespace-nowrap">
                  <Globe className="h-3 w-3" />
                  IMAT {activeExamAccess?.examYear || 2026}/27
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={logout}
            title="Sign out"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </header>
    </>
  );
};

// Keep named export alias `Navbar` for compatibility
export const Navbar = SidebarNav;
