import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../shared/context/AuthContext";
import {
  CONSULTANCY_SERVICES,
  CONSULTANCY_STATUS_OPTIONS,
  CONSULTANCY_STATUS_STYLES,
  getRequestProgress,
  getServiceShortLabel,
  listConsultancyRequests,
  markAllConsultancyNotificationsSeen,
  updateConsultancyRequest,
  type ConsultancyRequest,
  type ConsultancyRequestStatus,
} from "./consultancyStore";
import {
  Briefcase,
  ArrowRight,
  Clock,
  CheckCircle2,
  FileWarning,
  Users,
  Globe2,
  CalendarDays,
  Megaphone,
  Copy,
  Bell,
} from "lucide-react";

export const ConsultantDashboard: React.FC = () => {
  const { user } = useAuth();
  const [requests, setRequests] = useState<ConsultancyRequest[]>(() => listConsultancyRequests());
  const [copiedCode, setCopiedCode] = useState(false);

  const unread = useMemo(() => requests.filter((r) => !r.seenByConsultant), [requests]);

  const stats = useMemo(() => {
    const notVerified = requests.filter((r) => r.status === "NOT_VERIFIED").length;
    const inProgress = requests.filter(
      (r) => r.status === "IN_PROGRESS" || r.status === "IN_REVIEW",
    ).length;
    const verified = requests.filter((r) => r.status === "VERIFIED").length;
    return { total: requests.length, notVerified, inProgress, verified };
  }, [requests]);

  const referralCode = useMemo(() => {
    const prefix = (user?.fullName || user?.email || "AGENT")
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase()
      .slice(0, 5);
    return `SIM-${prefix || "AGENT"}-26`;
  }, [user]);

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(referralCode).catch(() => undefined);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleQuickStatus = (id: string, status: ConsultancyRequestStatus) => {
    const next = updateConsultancyRequest(id, {
      status,
      seenByConsultant: true,
      assignedConsultantEmail: user?.email || null,
    });
    setRequests(next);
  };

  const handleMarkAllRead = () => {
    setRequests(markAllConsultancyNotificationsSeen());
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-50 text-amber-800 border border-amber-200">
              <Briefcase className="h-3.5 w-3.5" />
              Study Abroad Consultant Desk
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
              <Globe2 className="h-3 w-3" />
              Higher Medical Studies
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900">
            Welcome, {user?.fullName || user?.email || "Consultant"}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage student study-abroad notifications, verify Passport, HRD, Apostille, Scholarship, Universitaly, and IMAT documents, and update student application status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5">
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-700">
              Consultant Referral Code
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-sm font-black text-slate-900 tracking-wide">
                {referralCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                title="Copy referral code"
                className="p-1 rounded hover:bg-amber-100 text-amber-800"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              {copiedCode && (
                <span className="text-[10px] font-bold text-emerald-700">Copied</span>
              )}
            </div>
          </div>

          <Link
            to="/consultancy"
            className="inline-flex items-center gap-2 px-4 py-3 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors"
          >
            Open Consultancy Workspace
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Live Unread Notification Alert */}
      {unread.length > 0 && (
        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-black text-amber-950">
              <Bell className="h-4 w-4 text-amber-700" />
              {unread.length} New Student Consultancy{" "}
              {unread.length === 1 ? "Notification" : "Notifications"}
            </div>
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="px-3 py-1 rounded-lg bg-amber-900 hover:bg-amber-950 text-white text-[11px] font-bold cursor-pointer"
            >
              Mark All Read
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {unread.slice(0, 4).map((req) => (
              <div
                key={req.id}
                className="rounded-xl bg-white border border-amber-200 p-3.5 text-xs space-y-1"
              >
                <div className="font-black text-slate-900">{req.studentName}</div>
                <div className="text-slate-600">
                  {req.studentEmail} {req.phone ? `• ${req.phone}` : ""}
                </div>
                <div className="text-slate-500">
                  {req.targetDestination} &bull; Intake {req.targetIntake}
                </div>
                {req.studentNotes && (
                  <div className="text-[11px] text-slate-600 italic truncate">
                    &ldquo;{req.studentNotes}&rdquo;
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold">Total Cases</span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">{stats.total}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold">Not Verified</span>
            <FileWarning className="h-4 w-4 text-rose-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">{stats.notVerified}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold">In Progress / Review</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">{stats.inProgress}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold">Verified</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">{stats.verified}</div>
        </div>
      </div>

      {/* Recent Student Consultancy Queue */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-black text-slate-900">Student Consultancy Queue</h2>
            <p className="text-xs text-slate-500">
              Latest inquiries submitted by students preparing to study abroad.
            </p>
          </div>
          <Link
            to="/consultancy"
            className="text-xs font-bold text-blue-700 hover:underline flex items-center gap-1"
          >
            Verify Documents
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {requests.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center space-y-1.5">
            <Briefcase className="h-7 w-7 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">No active student requests yet</p>
            <p className="text-xs text-slate-500">
              When students submit the consultancy assistance form, notifications will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {requests.slice(0, 5).map((req) => {
              const badge = CONSULTANCY_STATUS_STYLES[req.status];
              const progress = getRequestProgress(req);
              return (
                <div
                  key={req.id}
                  className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black text-slate-900">{req.studentName}</span>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-black border ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      {!req.seenByConsultant && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-300">
                          New
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {req.studentEmail} &bull; {req.targetDestination} ({req.targetIntake})
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-600">
                      <div className="h-1.5 w-28 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full"
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>
                      <span>
                        {progress.verified}/{progress.total} verified ({progress.percent}%)
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {req.services.map((key) => (
                        <span
                          key={key}
                          className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200"
                        >
                          {getServiceShortLabel(key)}
                        </span>
                      ))}
                    </div>
                  </div>
                  <select
                    value={req.status}
                    onChange={(e) =>
                      handleQuickStatus(req.id, e.target.value as ConsultancyRequestStatus)
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white shrink-0"
                  >
                    {CONSULTANCY_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {CONSULTANCY_STATUS_STYLES[st].label}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Consultancy Focus Areas & Quick Links */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
          <h2 className="text-base font-black text-slate-900">Consultancy Verification Tracks</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {CONSULTANCY_SERVICES.map((svc) => (
              <div
                key={svc.key}
                className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-1"
              >
                <div className="text-xs font-black text-slate-900">{svc.title}</div>
                <p className="text-[11px] text-slate-600 leading-relaxed">{svc.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-3">
          <h2 className="text-base font-black text-slate-900">Quick Actions</h2>
          <Link
            to="/consultancy"
            className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-800"
          >
            <span className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-blue-700" />
              Verify Student Cases
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
          </Link>
          <Link
            to="/calendar"
            className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-800"
          >
            <span className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-purple-700" />
              Academic Calendar &amp; Deadlines
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
          </Link>
          <Link
            to="/announcements"
            className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-800"
          >
            <span className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-emerald-700" />
              Official Announcements
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
          </Link>
        </div>
      </div>
    </div>
  );
};
