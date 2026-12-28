import React, { useMemo, useState } from "react";
import { useAuth } from "../../shared/context/AuthContext";
import {
  CONSULTANCY_SERVICES,
  CONSULTANCY_STATUS_OPTIONS,
  CONSULTANCY_STATUS_STYLES,
  createConsultancyRequest,
  deleteConsultancyRequest,
  getRequestProgress,
  getServiceShortLabel,
  listConsultancyRequests,
  markAllConsultancyNotificationsSeen,
  toggleConsultancyChecklistItem,
  updateConsultancyRequest,
  type ConsultancyRequest,
  type ConsultancyRequestStatus,
  type ConsultancyServiceKey,
} from "./consultancyStore";
import {
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Globe2,
  GraduationCap,
  Plane,
  ShieldCheck,
  Trash2,
  AlertCircle,
  Send,
  Bell,
  Clock,
  Lock,
} from "lucide-react";

export const ConsultancyPage: React.FC = () => {
  const { user, userRole, isAdmin } = useAuth();
  const isConsultantOrAdmin = userRole === "CONSULTANT_AGENT" || isAdmin;

  const [requests, setRequests] = useState<ConsultancyRequest[]>(() => listConsultancyRequests());
  const [statusFilter, setStatusFilter] = useState<ConsultancyRequestStatus | "ALL">("ALL");

  // Student submission form state
  const [phone, setPhone] = useState("");
  const [targetDestination, setTargetDestination] = useState("Italy (Medicine & Surgery — IMAT)");
  const [targetIntake, setTargetIntake] = useState("2026/27");
  const [selectedServices, setSelectedServices] = useState<ConsultancyServiceKey[]>([
    "PASSPORT",
    "HRD_ATTESTATION",
    "APOSTILLE",
    "UNIVERSITALY",
    "IMAT_VERIFICATION",
  ]);
  const [studentNotes, setStudentNotes] = useState("");

  // Advisor note drafts keyed by request ID
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const unreadNotifications = useMemo(
    () => (isConsultantOrAdmin ? requests.filter((r) => !r.seenByConsultant) : []),
    [isConsultantOrAdmin, requests],
  );

  const visibleRequests = useMemo(() => {
    const base = isConsultantOrAdmin
      ? requests
      : requests.filter(
          (r) =>
            r.studentId === user?.id ||
            r.studentEmail.toLowerCase() === (user?.email || "").toLowerCase(),
        );
    return statusFilter === "ALL" ? base : base.filter((r) => r.status === statusFilter);
  }, [isConsultantOrAdmin, requests, statusFilter, user]);

  const toggleService = (key: ConsultancyServiceKey) => {
    setSelectedServices((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  };

  const handleSubmitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!user) {
      setErrorMsg("You must be signed in to submit a consultancy request.");
      return;
    }
    if (selectedServices.length === 0) {
      setErrorMsg("Select at least one study-abroad consultancy service.");
      return;
    }

    const created = createConsultancyRequest({
      studentId: user.id,
      studentName: user.fullName || user.email,
      studentEmail: user.email,
      phone,
      targetDestination,
      targetIntake,
      services: selectedServices,
      studentNotes,
    });
    setRequests(listConsultancyRequests());
    setPhone("");
    setStudentNotes("");
    setSuccessMsg(
      `Consultancy request submitted (${created.targetIntake}). Our Consultant Agent has been notified with your full details. Track your verification progress below.`,
    );
  };

  const handleStatusChange = (id: string, status: ConsultancyRequestStatus) => {
    if (!isConsultantOrAdmin) return;
    const updated = updateConsultancyRequest(id, {
      status,
      seenByConsultant: true,
      assignedConsultantEmail: user?.email || null,
    });
    setRequests(updated);
    setSuccessMsg(`Case status updated to ${CONSULTANCY_STATUS_STYLES[status].label}.`);
  };

  const handleSaveAdvisorNote = (req: ConsultancyRequest) => {
    if (!isConsultantOrAdmin) return;
    const text = (noteDrafts[req.id] ?? req.advisorNotes).trim();
    const updated = updateConsultancyRequest(req.id, {
      advisorNotes: text,
      seenByConsultant: true,
      assignedConsultantEmail: user?.email || req.assignedConsultantEmail,
    });
    setRequests(updated);
    setSuccessMsg("Advisor feedback saved and shared with student.");
  };

  const handleToggleChecklist = (requestId: string, itemId: string) => {
    if (!isConsultantOrAdmin) return;
    const updated = toggleConsultancyChecklistItem(requestId, itemId, true);
    setRequests(updated);
  };

  const handleMarkSeen = (id: string) => {
    const updated = updateConsultancyRequest(id, { seenByConsultant: true });
    setRequests(updated);
  };

  const handleMarkAllSeen = () => {
    const updated = markAllConsultancyNotificationsSeen();
    setRequests(updated);
  };

  const handleDelete = (id: string) => {
    const updated = deleteConsultancyRequest(id);
    setRequests(updated);
    setSuccessMsg("Consultancy request removed.");
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-50 text-blue-800 border border-blue-200">
              <Plane className="h-3.5 w-3.5" />
              Study Abroad Consultancy
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              <Globe2 className="h-3 w-3" />
              Italy &bull; Higher Medical Studies
            </span>
          </div>
          <h1 className="text-2xl font-black text-slate-900">
            {isConsultantOrAdmin
              ? "Student Consultancy Case Verification"
              : "Study Abroad & IMAT Consultancy"}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isConsultantOrAdmin
              ? "Receive student inquiry notifications, verify Passport, HRD, Apostille, Scholarship, Universitaly, and IMAT documents, and update application verification status."
              : "Request dedicated guidance for Passport, HRD Attestation, Apostille, Scholarship docs, Universitaly pre-enrollment, and IMAT verification. Documents are verified by your Consultant Agent."}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isConsultantOrAdmin && unreadNotifications.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-center">
              <div className="text-lg font-black text-amber-800">{unreadNotifications.length}</div>
              <div className="text-[11px] font-bold text-amber-700">New Alerts</div>
            </div>
          )}
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center">
            <div className="text-lg font-black text-slate-900">{visibleRequests.length}</div>
            <div className="text-[11px] font-semibold text-slate-500">
              {isConsultantOrAdmin ? "Active Cases" : "My Requests"}
            </div>
          </div>
        </div>
      </div>

      {/* Consultant Unread Student Notifications */}
      {isConsultantOrAdmin && unreadNotifications.length > 0 && (
        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-black text-amber-950">
              <Bell className="h-4 w-4 text-amber-700" />
              New Student Consultancy Notifications ({unreadNotifications.length})
            </div>
            <button
              type="button"
              onClick={handleMarkAllSeen}
              className="px-3 py-1 rounded-lg bg-amber-900 hover:bg-amber-950 text-white text-[11px] font-bold cursor-pointer"
            >
              Mark All Read
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {unreadNotifications.map((n) => (
              <div
                key={n.id}
                className="rounded-xl bg-white border border-amber-200 p-3.5 text-xs space-y-1.5 flex items-start justify-between gap-2"
              >
                <div className="space-y-1 min-w-0">
                  <div className="font-black text-slate-900">{n.studentName}</div>
                  <div className="text-slate-600">
                    {n.studentEmail} {n.phone ? `• ${n.phone}` : ""}
                  </div>
                  <div className="text-slate-500">
                    {n.targetDestination} &bull; Intake {n.targetIntake}
                  </div>
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {n.services.map((key) => (
                      <span
                        key={key}
                        className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold"
                      >
                        {getServiceShortLabel(key)}
                      </span>
                    ))}
                  </div>
                  {n.studentNotes && (
                    <div className="text-[11px] text-slate-600 italic">
                      &ldquo;{n.studentNotes}&rdquo;
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleMarkSeen(n.id)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 shrink-0 cursor-pointer"
                >
                  Acknowledge
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          {successMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Services Grid */}
      <div className="space-y-3">
        <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-blue-700" />
          Available Higher-Studies Services
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {CONSULTANCY_SERVICES.map((svc) => (
            <div
              key={svc.key}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-2.5"
            >
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                  <FileCheck2 className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-black text-slate-900">{svc.title}</h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{svc.description}</p>
              <div className="pt-1 space-y-1">
                <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Required Documents
                </div>
                {svc.requiredDocs.map((doc) => (
                  <div key={doc} className="text-[11px] text-slate-600 flex items-center gap-1.5">
                    <ClipboardCheck className="h-3 w-3 text-emerald-600 shrink-0" />
                    <span>{doc}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Student Request Form */}
      {!isConsultantOrAdmin && (
        <form
          onSubmit={handleSubmitRequest}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-blue-700" />
            <div>
              <h2 className="text-base font-black text-slate-900">
                Request Study-Abroad Consultancy
              </h2>
              <p className="text-xs text-slate-500">
                Submitting this form notifies your Consultant Agent immediately with all your details.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Phone / WhatsApp *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX / +39..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Target Destination / Program
              </label>
              <input
                type="text"
                value={targetDestination}
                onChange={(e) => setTargetDestination(e.target.value)}
                placeholder="Italy (Medicine & Surgery — IMAT)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Target Intake</label>
              <select
                value={targetIntake}
                onChange={(e) => setTargetIntake(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold bg-white"
              >
                <option value="2026/27">2026/27</option>
                <option value="2027/28">2027/28</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2">
              Services Needed *
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {CONSULTANCY_SERVICES.map((svc) => {
                const checked = selectedServices.includes(svc.key);
                return (
                  <button
                    key={svc.key}
                    type="button"
                    onClick={() => toggleService(svc.key)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left text-xs font-bold transition-colors ${
                      checked
                        ? "bg-blue-50 border-blue-300 text-blue-900"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <ShieldCheck
                      className={`h-4 w-4 shrink-0 ${checked ? "text-blue-700" : "text-slate-300"}`}
                    />
                    <span>{svc.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Questions or Notes (optional)
            </label>
            <textarea
              rows={3}
              value={studentNotes}
              onChange={(e) => setStudentNotes(e.target.value)}
              placeholder="Share passport validity, preferred Italian universities, or scholarship questions..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 transition-colors cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Submit Consultancy Request
            </button>
          </div>
        </form>
      )}

      {/* Case Tracking / Queue */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-black text-slate-900">
            {isConsultantOrAdmin ? "Student Consultancy Cases" : "My Consultancy Requests"} (
            {visibleRequests.length})
          </h2>

          <div className="flex flex-wrap items-center gap-1.5">
            {(["ALL", ...CONSULTANCY_STATUS_OPTIONS] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                  statusFilter === st
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                }`}
              >
                {st === "ALL" ? "All" : CONSULTANCY_STATUS_STYLES[st].label}
              </button>
            ))}
          </div>
        </div>

        {visibleRequests.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
            <Briefcase className="h-8 w-8 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-700">
              {isConsultantOrAdmin
                ? "No student consultancy requests yet"
                : "You have not submitted a consultancy request yet"}
            </p>
            <p className="text-xs text-slate-500">
              {isConsultantOrAdmin
                ? "When students submit the consultancy assistance form, their notification and verification checklist will appear here."
                : "Use the form above to request guidance for Passport, HRD, Apostille, Scholarship docs, Universitaly, or IMAT verification."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {visibleRequests.map((req) => {
              const badge = CONSULTANCY_STATUS_STYLES[req.status];
              const progress = getRequestProgress(req);
              return (
                <div
                  key={req.id}
                  className={`bg-white rounded-2xl border p-5 shadow-xs space-y-4 ${
                    isConsultantOrAdmin && !req.seenByConsultant
                      ? "border-amber-300 ring-1 ring-amber-200"
                      : "border-slate-200"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-black text-slate-900">{req.studentName}</h3>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-black border ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        {isConsultantOrAdmin && !req.seenByConsultant && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-300">
                            New
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                          Intake {req.targetIntake}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {req.studentEmail} {req.phone ? `• ${req.phone}` : ""} &bull;{" "}
                        {req.targetDestination}
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {req.services.map((key) => (
                          <span
                            key={key}
                            className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200"
                          >
                            {getServiceShortLabel(key)}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {isConsultantOrAdmin && (
                        <select
                          value={req.status}
                          onChange={(e) =>
                            handleStatusChange(req.id, e.target.value as ConsultancyRequestStatus)
                          }
                          aria-label="Update consultancy status"
                          className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-bold bg-white"
                        >
                          {CONSULTANCY_STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {CONSULTANCY_STATUS_STYLES[st].label}
                            </option>
                          ))}
                        </select>
                      )}
                      {(isConsultantOrAdmin || req.studentId === user?.id) && (
                        <button
                          type="button"
                          onClick={() => handleDelete(req.id)}
                          title="Delete request"
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Application Processing Progress Bar */}
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-black text-slate-900">
                        Application Processed: {progress.percent}%
                      </span>
                      <span className="text-[11px] font-bold text-slate-600">
                        <span className="text-emerald-700">{progress.verified} Verified</span>
                        {" • "}
                        <span className="text-amber-700">
                          {progress.remaining} Left for Approval
                        </span>
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-white border border-slate-200 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          progress.percent === 100
                            ? "bg-emerald-600"
                            : progress.percent > 0
                              ? "bg-blue-600"
                              : "bg-slate-300"
                        }`}
                        style={{ width: `${Math.max(progress.percent === 0 ? 0 : 4, progress.percent)}%` }}
                      />
                    </div>
                  </div>

                  {req.studentNotes && (
                    <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                      <span className="font-bold text-slate-900">Student Note: </span>
                      {req.studentNotes}
                    </div>
                  )}

                  {/* Document Verification Checklist */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                        Document Verification ({progress.verified}/{progress.total} verified &bull;{" "}
                        {progress.remaining} remaining)
                      </div>
                      {!isConsultantOrAdmin && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                          <Lock className="h-3 w-3 text-slate-400" />
                          Verified by Consultant Agent only
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {req.checklist.map((item) =>
                        isConsultantOrAdmin ? (
                          <label
                            key={item.id}
                            className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs cursor-pointer transition-colors ${
                              item.completed
                                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                                : "bg-slate-50/60 border-slate-200 text-slate-700 hover:bg-slate-100/70"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={item.completed}
                              onChange={() => handleToggleChecklist(req.id, item.id)}
                              className="rounded border-slate-300 text-emerald-600"
                            />
                            <span className={item.completed ? "font-bold" : ""}>{item.label}</span>
                          </label>
                        ) : (
                          <div
                            key={item.id}
                            className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs ${
                              item.completed
                                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                                : "bg-slate-50/60 border-slate-200 text-slate-600"
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {item.completed ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                              ) : (
                                <Clock className="h-4 w-4 text-amber-500 shrink-0" />
                              )}
                              <span className="truncate">{item.label}</span>
                            </span>
                            <span
                              className={`text-[10px] font-black shrink-0 ${
                                item.completed ? "text-emerald-700" : "text-amber-700"
                              }`}
                            >
                              {item.completed ? "Verified" : "Pending"}
                            </span>
                          </div>
                        ),
                      )}
                    </div>
                  </div>

                  {/* Advisor Feedback */}
                  {isConsultantOrAdmin ? (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        type="text"
                        value={noteDrafts[req.id] ?? req.advisorNotes}
                        onChange={(e) =>
                          setNoteDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="Add advisor guidance or missing document instructions..."
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveAdvisorNote(req)}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 cursor-pointer"
                      >
                        Save Note
                      </button>
                    </div>
                  ) : (
                    req.advisorNotes && (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">
                        <span className="font-bold">Consultant Guidance: </span>
                        {req.advisorNotes}
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
