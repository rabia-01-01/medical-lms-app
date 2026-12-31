import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AdminUserRole,
  AnnouncementPriority,
  AssessmentType,
  CommunicationTrackScope,
  CommunityCategory,
  ExamTrackCode,
  PaymentMethod,
  PlanAudience,
  PlanTrackScope,
  ResourceType,
} from "@MedPrep/api-contracts";
import { apiClient } from "../../shared/api/client";
import { useAuth } from "../../shared/context/AuthContext";
import {
  ShieldCheck,
  Users,
  Building2,
  FileText,
  CreditCard,
  CheckCircle2,
  BarChart2,
  Megaphone,
  MessageSquare,
  Plus,
  Trash2,
  AlertCircle,
  TicketPercent,
  Eye,
} from "lucide-react";

type AdminSection =
  | "USERS"
  | "BRANCHES"
  | "RESOURCES"
  | "PAYMENTS"
  | "ASSESSMENTS"
  | "POLLS"
  | "ANNOUNCEMENTS"
  | "COMMUNITY";

export const AdminControlPage: React.FC = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { user: currentUser, logout, startSeeAs } = useAuth();
  const [section, setSection] = useState<AdminSection>("USERS");
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);

  // 1. Users form state
  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [userPassword, setUserPassword] = useState("MedPrep@2026");
  const [userRole, setUserRole] = useState<AdminUserRole>("STUDENT");
  const [userTrack, setUserTrack] = useState<PlanTrackScope>("NEET_UG");
  const [userRefCode, setUserRefCode] = useState("");

  // 2. Branches / Institutes & Batches form state
  const [instName, setInstName] = useState("");
  const [instCode, setInstCode] = useState("");
  const [instCity, setInstCity] = useState("");
  const [instEmail, setInstEmail] = useState("");
  const [instTracks, setInstTracks] = useState<PlanTrackScope>("BOTH");
  const [batchName, setBatchName] = useState("");
  const [batchTrack, setBatchTrack] = useState<ExamTrackCode>("NEET_UG");
  const [batchStartsOn, setBatchStartsOn] = useState("2026-07-01");
  const [batchEndsOn, setBatchEndsOn] = useState("2027-05-31");

  // 3. Resources form state
  const [resTitle, setResTitle] = useState("");
  const [resType, setResType] = useState<ResourceType>("PDF");
  const [resTrack, setResTrack] = useState<ExamTrackCode>("NEET_UG");
  const [resDesc, setResDesc] = useState("");

  // 4. Payments & Plans form state
  const [planCode, setPlanCode] = useState("");
  const [planName, setPlanName] = useState("");
  const [planAudience, setPlanAudience] = useState<PlanAudience>("STUDENT");
  const [planTrack, setPlanTrack] = useState<PlanTrackScope>("BOTH");
  const [planMonthly, setPlanMonthly] = useState("799");
  const [planAnnual, setPlanAnnual] = useState("6999");
  const [paySubId, setPaySubId] = useState("usr-demo-student");
  const [payPlanCode, setPayPlanCode] = useState("NEET_UG_PRO");
  const [payAmount, setPayAmount] = useState("3999");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("INVOICE");

  // 5. Assessments form state
  const [assTitle, setAssTitle] = useState("");
  const [assTrack, setAssTrack] = useState<ExamTrackCode>("NEET_UG");
  const [assType, setAssType] = useState<AssessmentType>("TOPIC_PRACTICE");
  const [assDuration, setAssDuration] = useState("30");

  // 6. Polls form state
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollTrack, setPollTrack] = useState<CommunicationTrackScope>("ALL");
  const [pollOptions, setPollOptions] = useState("Option A: Morning\nOption B: Evening");

  // 7. Announcements form state
  const [annTitle, setAnnTitle] = useState("");
  const [annBody, setAnnBody] = useState("");
  const [annTrack, setAnnTrack] = useState<CommunicationTrackScope>("ALL");
  const [annPriority, setAnnPriority] = useState<AnnouncementPriority>("NORMAL");

  // 8. Community form state
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postCategory, setPostCategory] = useState<CommunityCategory>("ADMINISTRATION");
  const [postTrack, setPostTrack] = useState<CommunicationTrackScope>("ALL");

  // Queries
  const { data: users = [] } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => apiClient.listAdminUsers(),
  });
  const { data: institutes = [] } = useQuery({
    queryKey: ["growth-institutes"],
    queryFn: () => apiClient.listInstitutes(),
  });
  const { data: batches = [] } = useQuery({
    queryKey: ["batches-list"],
    queryFn: () => apiClient.listBatches(),
  });
  const { data: neetResources = [] } = useQuery({
    queryKey: ["resources", "NEET_UG"],
    queryFn: () => apiClient.getResources({ examTrack: "NEET_UG" }),
  });
  const { data: imatResources = [] } = useQuery({
    queryKey: ["resources", "IMAT"],
    queryFn: () => apiClient.getResources({ examTrack: "IMAT" }),
  });
  const resources = [...neetResources, ...imatResources];
  const { data: plans = [] } = useQuery({
    queryKey: ["growth-plans"],
    queryFn: () => apiClient.listPlans(),
  });
  const { data: payments = [] } = useQuery({
    queryKey: ["admin-payments"],
    queryFn: () => apiClient.listAllPayments(),
  });
  const { data: neetAssessments = [] } = useQuery({
    queryKey: ["assessments", "NEET_UG"],
    queryFn: () => apiClient.listAssessments("NEET_UG"),
  });
  const { data: imatAssessments = [] } = useQuery({
    queryKey: ["assessments", "IMAT"],
    queryFn: () => apiClient.listAssessments("IMAT"),
  });
  const assessments = [...neetAssessments, ...imatAssessments];
  const { data: neetQuestions = [] } = useQuery({
    queryKey: ["questions", "NEET_UG"],
    queryFn: () => apiClient.listQuestions("NEET_UG"),
  });
  const { data: imatQuestions = [] } = useQuery({
    queryKey: ["questions", "IMAT"],
    queryFn: () => apiClient.listQuestions("IMAT"),
  });
  const { data: polls = [] } = useQuery({
    queryKey: ["community-polls", "ALL"],
    queryFn: () => apiClient.listPolls("ALL"),
  });
  const { data: announcements = [] } = useQuery({
    queryKey: ["announcements", "ALL"],
    queryFn: () => apiClient.listAnnouncements("ALL"),
  });
  const { data: posts = [] } = useQuery({
    queryKey: ["community-posts", "ALL"],
    queryFn: () => apiClient.listCommunityPosts("ALL"),
  });

  const runAction = async (fn: () => Promise<void>, successText: string) => {
    setStatusMsg(null);
    setBusy(true);
    try {
      await fn();
      setStatusMsg({ type: "success", text: successText });
    } catch (err: unknown) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "Operation failed.",
      });
    } finally {
      setBusy(false);
    }
  };

  const tabs: Array<{
    id: AdminSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
      { id: "USERS", label: `Users (${users.length})`, icon: Users },
      { id: "BRANCHES", label: `Branches (${institutes.length + batches.length})`, icon: Building2 },
      { id: "RESOURCES", label: `Resources (${resources.length})`, icon: FileText },
      { id: "PAYMENTS", label: `Payments (${payments.length})`, icon: CreditCard },
      { id: "ASSESSMENTS", label: `Assessments (${assessments.length})`, icon: CheckCircle2 },
      { id: "POLLS", label: `Polls (${polls.length})`, icon: BarChart2 },
      { id: "ANNOUNCEMENTS", label: `Announcements (${announcements.length})`, icon: Megaphone },
      { id: "COMMUNITY", label: `Community Chats (${posts.length})`, icon: MessageSquare },
    ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-700 mb-2">
            <ShieldCheck className="h-4 w-4" />
            Administrator Full Control Center
          </div>
          <h1 className="text-2xl font-black text-slate-900">
            Users, Branches, Content, Payments & Community Console
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Full administrative Add &amp; Delete controls across Users, Branches/Institutes,
            Batches, Resources, Payments, Assessments, Polls, Announcements, and Community chats.
          </p>
        </div>
        <Link
          to="/coupons"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 shrink-0"
        >
          <TicketPercent className="h-4 w-4 text-emerald-400" />
          Manage Coupons &amp; Referrals
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = section === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSection(t.id);
                setStatusMsg(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border ${active
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div
          className={`p-4 rounded-xl border text-xs flex items-center gap-2 ${statusMsg.type === "success"
            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
            : "bg-red-50 border-red-200 text-red-700"
            }`}
        >
          {statusMsg.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          {statusMsg.text}
        </div>
      )}

      {/* 1. USERS */}
      {section === "USERS" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiClient.createAdminUser({
                  fullName: userName.trim(),
                  email: userEmail.trim(),
                  password: userPassword.trim() || "MedPrep@2026",
                  role: userRole,
                  examTrack: userTrack,
                  referralCode: userRefCode.trim() || null,
                });
                setUserName("");
                setUserEmail("");
                setUserRefCode("");
                queryClient.invalidateQueries({ queryKey: ["admin-users"] });
              }, "User account added.");
            }}
            className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit"
          >
            <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Plus className="h-4 w-4 text-emerald-600" /> Add User
            </h2>
            <input
              type="text"
              required
              minLength={2}
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="Full Name *"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <input
              type="email"
              required
              value={userEmail}
              onChange={(e) => setUserEmail(e.target.value)}
              placeholder="Email Address *"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={userRole}
                onChange={(e) => setUserRole(e.target.value as AdminUserRole)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="STUDENT">STUDENT</option>
                <option value="FACULTY">FACULTY</option>
                <option value="CONSULTANT_AGENT">CONSULTANT_AGENT</option>
                <option value="INSTITUTE_ADMIN">INSTITUTE_ADMIN</option>
                <option value="PLATFORM_ADMIN">PLATFORM_ADMIN</option>
              </select>
              <select
                value={userTrack}
                onChange={(e) => setUserTrack(e.target.value as PlanTrackScope)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="NEET_UG">NEET-UG</option>
                <option value="IMAT">IMAT</option>
                <option value="BOTH">BOTH</option>
              </select>
            </div>
            <input
              type="text"
              required
              minLength={6}
              value={userPassword}
              onChange={(e) => setUserPassword(e.target.value)}
              placeholder="Login Password (min 6 chars) *"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            {userRole === "CONSULTANT_AGENT" && (
              <input
                type="text"
                value={userRefCode}
                onChange={(e) => setUserRefCode(e.target.value.toUpperCase())}
                placeholder="Consultant Referral Code (Optional)"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs uppercase font-mono"
              />
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
            >
              Add User
            </button>
          </form>

          <div className="lg:col-span-8 space-y-2">
            {users.map((u) => {
              const currentEmail = (currentUser?.email || "").toLowerCase();
              const rowEmail = (u.email || "").toLowerCase();
              const isSelf =
                currentUser?.id === u.id ||
                (Boolean(currentEmail) && currentEmail === rowEmail);
              const isAdminAccount =
                u.role === "PLATFORM_ADMIN" || u.role === "INSTITUTE_ADMIN";
              return (
                <div
                  key={u.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="text-xs min-w-0 flex-1">
                    <div className="font-black text-slate-900 flex flex-wrap items-center gap-1.5">
                      <span>{u.fullName}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold">
                        {u.role}
                      </span>
                      {isSelf && (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                          Current Session
                        </span>
                      )}
                      {u.status === "PENDING" ? (
                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                          Pending Approval
                        </span>
                      ) : u.status === "SUSPENDED" ? (
                        <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                          Suspended
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                          Approved
                        </span>
                      )}
                      {u.passwordResetRequested && (
                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-bold">
                          Reset Requested
                        </span>
                      )}
                      {u.hasActiveResetCode && (
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                          Code Active
                        </span>
                      )}
                    </div>
                    <div className="text-slate-500 mt-0.5">
                      {u.email || "No email"} &bull; Tracks:{" "}
                      {Array.isArray(u.examTracks) ? u.examTracks.join(", ") : "—"}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {u.status !== "ACTIVE" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(async () => {
                            await apiClient.approveAdminUser(u.id);
                            await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
                          }, `Approved ${u.email}. User can now access resources, courses, batches, and assessments.`)
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                      >
                        Approve
                      </button>
                    )}
                    {!isSelf && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          startSeeAs(u);
                          navigate("/dashboard");
                        }}
                        title={`Preview dashboard as ${u.fullName}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View As
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setStatusMsg(null);
                        setBusy(true);
                        try {
                          const issued = await apiClient.issuePasswordResetCode(u.id);
                          await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
                          setStatusMsg({
                            type: "success",
                            text: `1-time reset code for ${u.email}: ${issued.resetCode}`,
                          });
                        } catch (err: unknown) {
                          setStatusMsg({
                            type: "error",
                            text:
                              err instanceof Error
                                ? err.message
                                : "Could not generate reset code.",
                          });
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Generate 1-Time Reset Code
                    </button>
                    {isAdminAccount && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={async () => {
                          setStatusMsg(null);
                          setBusy(true);
                          try {
                            const res = await apiClient.suspendAdminAccount(u.id);
                            await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
                            if (res.deletedSelf) {
                              logout();
                              navigate("/login", { replace: true });
                              return;
                            }
                            setStatusMsg({
                              type: "success",
                              text: `Suspended and deleted admin ${u.email}.${res.adminRegistrationOpen
                                ? " One-time Admin Registration is now open again."
                                : ""
                                }`,
                            });
                          } catch (err: unknown) {
                            setStatusMsg({
                              type: "error",
                              text:
                                err instanceof Error ? err.message : "Could not suspend admin.",
                            });
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                      >
                        Suspend
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy || isSelf}
                      title={
                        isSelf
                          ? "Use Suspend to delete your active admin account"
                          : `Delete user ${u.email}`
                      }
                      aria-label={`Delete user ${u.email}`}
                      onClick={() =>
                        runAction(async () => {
                          await apiClient.deleteAdminUser(u.id);
                          await queryClient.invalidateQueries({ queryKey: ["admin-users"] });
                        }, `Removed user ${u.email}.`)
                      }
                      className="p-2 rounded-lg text-red-600 hover:bg-red-50 border border-red-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 2. BRANCHES & BATCHES */}
      {section === "BRANCHES" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-black text-slate-900">Branches / Coaching Institutes</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiClient.onboardInstitute({
                    name: instName.trim(),
                    code: instCode.trim(),
                    city: instCity.trim(),
                    country: "India",
                    adminEmail: instEmail.trim(),
                    supportedTracks: instTracks,
                    seatLimit: 250,
                  });
                  setInstName("");
                  setInstCode("");
                  setInstCity("");
                  setInstEmail("");
                  queryClient.invalidateQueries({ queryKey: ["growth-institutes"] });
                }, "Branch / Institute added.");
              }}
              className="grid grid-cols-2 gap-2"
            >
              <input
                type="text"
                required
                minLength={3}
                value={instName}
                onChange={(e) => setInstName(e.target.value)}
                placeholder="Branch Name *"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <input
                type="text"
                required
                minLength={3}
                value={instCode}
                onChange={(e) => setInstCode(e.target.value.toUpperCase())}
                placeholder="Code (e.g., DELHI_01) *"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs uppercase"
              />
              <input
                type="text"
                required
                value={instCity}
                onChange={(e) => setInstCity(e.target.value)}
                placeholder="City *"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <input
                type="email"
                required
                value={instEmail}
                onChange={(e) => setInstEmail(e.target.value)}
                placeholder="Branch Admin Email *"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <select
                value={instTracks}
                onChange={(e) => setInstTracks(e.target.value as PlanTrackScope)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="BOTH">BOTH</option>
                <option value="NEET_UG">NEET-UG</option>
                <option value="IMAT">IMAT</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                Add Branch
              </button>
            </form>
            <div className="space-y-2">
              {institutes.map((inst) => (
                <div
                  key={inst.id}
                  className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-black text-slate-900">
                      {inst.name} ({inst.code})
                    </div>
                    <div className="text-slate-500">
                      {inst.city}, {inst.country} &bull; {inst.adminEmail}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(async () => {
                        await apiClient.deleteInstitute(inst.id);
                        queryClient.invalidateQueries({ queryKey: ["growth-institutes"] });
                      }, `Deleted branch "${inst.name}".`)
                    }
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 border border-red-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-black text-slate-900">Student Batches</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiClient.createBatch({
                    name: batchName.trim(),
                    examTrack: batchTrack,
                    academicCycle: "2026-2027",
                    startsOn: batchStartsOn,
                    endsOn: batchEndsOn,
                  });
                  setBatchName("");
                  queryClient.invalidateQueries({ queryKey: ["batches-list"] });
                }, "Batch created.");
              }}
              className="grid grid-cols-2 gap-2"
            >
              <input
                type="text"
                required
                minLength={3}
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="Batch Name *"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <select
                value={batchTrack}
                onChange={(e) => setBatchTrack(e.target.value as ExamTrackCode)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="NEET_UG">NEET-UG</option>
                <option value="IMAT">IMAT</option>
              </select>
              <input
                type="date"
                value={batchStartsOn}
                onChange={(e) => setBatchStartsOn(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <input
                type="date"
                value={batchEndsOn}
                onChange={(e) => setBatchEndsOn(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="col-span-2 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                Add Batch
              </button>
            </form>
            <div className="space-y-2">
              {batches.map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-black text-slate-900">{b.name}</div>
                    <div className="text-slate-500">
                      {b.examTrack} &bull; Enrolled: {b.enrolledCount}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(async () => {
                        await apiClient.deleteBatch(b.id);
                        queryClient.invalidateQueries({ queryKey: ["batches-list"] });
                      }, `Deleted batch "${b.name}".`)
                    }
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 border border-red-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. RESOURCES */}
      {section === "RESOURCES" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiClient.createResource({
                  title: resTitle.trim(),
                  description: resDesc.trim() || null,
                  resourceType: resType,
                  examVersionId: resTrack === "NEET_UG" ? "neet-2026" : "imat-2026",
                  examTrackCode: resTrack,
                  contentScope: "PLATFORM",
                  readingContent: resDesc.trim() || "Published study note.",
                  publishImmediately: true,
                  languageCode: "en",
                });
                setResTitle("");
                setResDesc("");
                queryClient.invalidateQueries({ queryKey: ["resources"] });
              }, "Resource created & published.");
            }}
            className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit"
          >
            <h2 className="text-sm font-black text-slate-900">Add &amp; Publish Resource</h2>
            <input
              type="text"
              required
              minLength={3}
              value={resTitle}
              onChange={(e) => setResTitle(e.target.value)}
              placeholder="Resource Title *"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={resTrack}
                onChange={(e) => setResTrack(e.target.value as ExamTrackCode)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="NEET_UG">NEET-UG</option>
                <option value="IMAT">IMAT</option>
              </select>
              <select
                value={resType}
                onChange={(e) => setResType(e.target.value as ResourceType)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="PDF">PDF</option>
                <option value="NOTE">NOTE</option>
                <option value="DPP">DPP</option>
                <option value="PYQ">PYQ</option>
                <option value="VIDEO">VIDEO</option>
              </select>
            </div>
            <textarea
              rows={3}
              value={resDesc}
              onChange={(e) => setResDesc(e.target.value)}
              placeholder="Description / study notes..."
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
            >
              Add Resource
            </button>
          </form>

          <div className="lg:col-span-8 space-y-2">
            {resources.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-black text-slate-900">{r.title}</div>
                  <div className="text-slate-500">
                    {r.examTrackCode} &bull; {r.resourceType} &bull; {r.status}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    runAction(async () => {
                      await apiClient.deleteResource(r.id);
                      queryClient.invalidateQueries({ queryKey: ["resources"] });
                    }, `Deleted resource "${r.title}".`)
                  }
                  className="p-2 rounded-lg text-red-600 hover:bg-red-50 border border-red-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. PAYMENTS & PLANS */}
      {section === "PAYMENTS" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-black text-slate-900">Record / Delete Payments</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiClient.createAdminPayment({
                    subscriberId: paySubId.trim(),
                    planCode: payPlanCode.trim(),
                    amountInr: Number(payAmount) || 0,
                    paymentMethod: payMethod,
                  });
                  queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
                }, "Payment record added.");
              }}
              className="grid grid-cols-2 gap-2"
            >
              <input
                type="text"
                required
                value={paySubId}
                onChange={(e) => setPaySubId(e.target.value)}
                placeholder="Subscriber ID *"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <select
                value={payPlanCode}
                onChange={(e) => setPayPlanCode(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                {plans.map((p) => (
                  <option key={p.code} value={p.code}>
                    {p.code}
                  </option>
                ))}
              </select>
              <input
                type="number"
                required
                min={0}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="Amount INR *"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="INVOICE">INVOICE</option>
                <option value="UPI">UPI</option>
                <option value="CARD">CARD</option>
                <option value="SANDBOX_TEST">SANDBOX_TEST</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="col-span-2 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                Add Payment Entry
              </button>
            </form>
            <div className="space-y-2">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-black text-slate-900">
                      INR {p.amountInr.toLocaleString("en-IN")} &bull; {p.planCode}
                    </div>
                    <div className="text-slate-500">
                      {p.referenceCode} &bull; Subscriber: {p.subscriberId}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(async () => {
                        await apiClient.deleteAdminPayment(p.id);
                        queryClient.invalidateQueries({ queryKey: ["admin-payments"] });
                      }, `Deleted payment ${p.referenceCode}.`)
                    }
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 border border-red-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-black text-slate-900">Subscription Plans</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(async () => {
                  await apiClient.createPlan({
                    code: planCode.trim().toUpperCase(),
                    name: planName.trim(),
                    audience: planAudience,
                    trackScope: planTrack,
                    monthlyPriceInr: Number(planMonthly) || 0,
                    annualPriceInr: Number(planAnnual) || 0,
                    features: ["Full timed test bank access", "Analytics & AI Study Tutor"],
                  });
                  setPlanCode("");
                  setPlanName("");
                  queryClient.invalidateQueries({ queryKey: ["growth-plans"] });
                }, "Subscription plan created.");
              }}
              className="grid grid-cols-2 gap-2"
            >
              <input
                type="text"
                required
                minLength={3}
                value={planCode}
                onChange={(e) => setPlanCode(e.target.value.toUpperCase())}
                placeholder="Plan Code *"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs uppercase"
              />
              <input
                type="text"
                required
                minLength={3}
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                placeholder="Plan Name *"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <select
                value={planAudience}
                onChange={(e) => setPlanAudience(e.target.value as PlanAudience)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="STUDENT">STUDENT</option>
                <option value="INSTITUTE">INSTITUTE</option>
              </select>
              <select
                value={planTrack}
                onChange={(e) => setPlanTrack(e.target.value as PlanTrackScope)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="BOTH">BOTH</option>
                <option value="NEET_UG">NEET-UG</option>
                <option value="IMAT">IMAT</option>
              </select>
              <input
                type="number"
                min={0}
                value={planMonthly}
                onChange={(e) => setPlanMonthly(e.target.value)}
                placeholder="Monthly INR"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <input
                type="number"
                min={0}
                value={planAnnual}
                onChange={(e) => setPlanAnnual(e.target.value)}
                placeholder="Annual INR"
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              />
              <button
                type="submit"
                disabled={busy}
                className="col-span-2 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
              >
                Add Plan
              </button>
            </form>
            <div className="space-y-2">
              {plans.map((pl) => (
                <div
                  key={pl.code}
                  className="p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-black text-slate-900">
                      {pl.name} ({pl.code})
                    </div>
                    <div className="text-slate-500">
                      {pl.audience} &bull; INR {pl.annualPriceInr}/yr
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(async () => {
                        await apiClient.deletePlan(pl.code);
                        queryClient.invalidateQueries({ queryKey: ["growth-plans"] });
                      }, `Deleted plan ${pl.code}.`)
                    }
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 border border-red-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5. ASSESSMENTS */}
      {section === "ASSESSMENTS" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const pool = assTrack === "NEET_UG" ? neetQuestions : imatQuestions;
              const vIds = pool
                .filter((q) => q.currentVersion.reviewStatus === "PUBLISHED")
                .map((q) => q.currentVersion.id)
                .slice(0, 10);
              if (vIds.length === 0) {
                setStatusMsg({
                  type: "error",
                  text: `No published questions available for ${assTrack} to attach.`,
                });
                return;
              }
              runAction(async () => {
                await apiClient.createAssessment({
                  title: assTitle.trim(),
                  examTrack: assTrack,
                  examYear: 2026,
                  assessmentType: assType,
                  durationMinutes: Number(assDuration) || 30,
                  questionVersionIds: vIds,
                });
                setAssTitle("");
                queryClient.invalidateQueries({ queryKey: ["assessments"] });
              }, "Assessment created and published.");
            }}
            className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit"
          >
            <h2 className="text-sm font-black text-slate-900">Create Assessment</h2>
            <input
              type="text"
              required
              minLength={3}
              value={assTitle}
              onChange={(e) => setAssTitle(e.target.value)}
              placeholder="Assessment Title *"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={assTrack}
                onChange={(e) => setAssTrack(e.target.value as ExamTrackCode)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="NEET_UG">NEET-UG</option>
                <option value="IMAT">IMAT</option>
              </select>
              <select
                value={assType}
                onChange={(e) => setAssType(e.target.value as AssessmentType)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="TOPIC_PRACTICE">TOPIC_PRACTICE</option>
                <option value="SUBJECT_TEST">SUBJECT_TEST</option>
                <option value="FULL_MOCK">FULL_MOCK</option>
              </select>
            </div>
            <input
              type="number"
              min={1}
              max={240}
              value={assDuration}
              onChange={(e) => setAssDuration(e.target.value)}
              placeholder="Duration Minutes"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
            >
              Add Assessment
            </button>
          </form>

          <div className="lg:col-span-8 space-y-2">
            {assessments.map((a) => (
              <div
                key={a.id}
                className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-black text-slate-900">{a.title}</div>
                  <div className="text-slate-500">
                    {a.examTrack} &bull; {a.questionCount} Qs &bull; {a.durationMinutes} min
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    runAction(async () => {
                      await apiClient.deleteAssessment(a.id);
                      queryClient.invalidateQueries({ queryKey: ["assessments"] });
                    }, `Deleted assessment "${a.title}".`)
                  }
                  className="p-2 rounded-lg text-red-600 hover:bg-red-50 border border-red-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 6. POLLS */}
      {section === "POLLS" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const opts = pollOptions
                .split("\n")
                .map((x) => x.trim())
                .filter(Boolean);
              runAction(async () => {
                await apiClient.createPoll({
                  question: pollQuestion.trim(),
                  examTrack: pollTrack,
                  options: opts,
                });
                setPollQuestion("");
                queryClient.invalidateQueries({ queryKey: ["community-polls"] });
              }, "Poll created.");
            }}
            className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit"
          >
            <h2 className="text-sm font-black text-slate-900">Create Poll</h2>
            <input
              type="text"
              required
              minLength={5}
              value={pollQuestion}
              onChange={(e) => setPollQuestion(e.target.value)}
              placeholder="Poll Question *"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <select
              value={pollTrack}
              onChange={(e) => setPollTrack(e.target.value as CommunicationTrackScope)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            >
              <option value="ALL">ALL</option>
              <option value="NEET_UG">NEET-UG</option>
              <option value="IMAT">IMAT</option>
            </select>
            <textarea
              rows={3}
              value={pollOptions}
              onChange={(e) => setPollOptions(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
            >
              Add Poll
            </button>
          </form>

          <div className="lg:col-span-8 space-y-2">
            {polls.map((poll) => (
              <div
                key={poll.id}
                className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-black text-slate-900">{poll.question}</div>
                  <div className="text-slate-500">
                    {poll.examTrack} &bull; {poll.options.length} options &bull; {poll.totalVotes}{" "}
                    votes
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    runAction(async () => {
                      await apiClient.deletePoll(poll.id);
                      queryClient.invalidateQueries({ queryKey: ["community-polls"] });
                    }, "Poll deleted.")
                  }
                  className="p-2 rounded-lg text-red-600 hover:bg-red-50 border border-red-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. ANNOUNCEMENTS */}
      {section === "ANNOUNCEMENTS" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiClient.createAnnouncement({
                  title: annTitle.trim(),
                  body: annBody.trim(),
                  examTrack: annTrack,
                  priority: annPriority,
                });
                setAnnTitle("");
                setAnnBody("");
                queryClient.invalidateQueries({ queryKey: ["announcements"] });
              }, "Announcement published.");
            }}
            className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit"
          >
            <h2 className="text-sm font-black text-slate-900">Add Announcement</h2>
            <input
              type="text"
              required
              minLength={3}
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Headline *"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={annTrack}
                onChange={(e) => setAnnTrack(e.target.value as CommunicationTrackScope)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="ALL">ALL</option>
                <option value="NEET_UG">NEET-UG</option>
                <option value="IMAT">IMAT</option>
              </select>
              <select
                value={annPriority}
                onChange={(e) => setAnnPriority(e.target.value as AnnouncementPriority)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="NORMAL">NORMAL</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
            </div>
            <textarea
              rows={3}
              required
              minLength={5}
              value={annBody}
              onChange={(e) => setAnnBody(e.target.value)}
              placeholder="Message *"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
            >
              Add Announcement
            </button>
          </form>

          <div className="lg:col-span-8 space-y-2">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="bg-white rounded-xl border border-slate-200 p-4 flex items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="font-black text-slate-900">{a.title}</div>
                  <div className="text-slate-500">
                    {a.examTrack} &bull; {a.priority} &bull; {a.body.slice(0, 90)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    runAction(async () => {
                      await apiClient.deleteAnnouncement(a.id);
                      queryClient.invalidateQueries({ queryKey: ["announcements"] });
                    }, "Announcement deleted.")
                  }
                  className="p-2 rounded-lg text-red-600 hover:bg-red-50 border border-red-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. COMMUNITY CHATS & REPLIES */}
      {section === "COMMUNITY" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAction(async () => {
                await apiClient.createCommunityPost({
                  title: postTitle.trim(),
                  body: postBody.trim(),
                  category: postCategory,
                  examTrack: postTrack,
                });
                setPostTitle("");
                setPostBody("");
                queryClient.invalidateQueries({ queryKey: ["community-posts"] });
              }, "Community discussion thread created.");
            }}
            className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-5 space-y-3 h-fit"
          >
            <h2 className="text-sm font-black text-slate-900">Start Community Thread</h2>
            <input
              type="text"
              required
              minLength={3}
              value={postTitle}
              onChange={(e) => setPostTitle(e.target.value)}
              placeholder="Subject *"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={postCategory}
                onChange={(e) => setPostCategory(e.target.value as CommunityCategory)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="ADMINISTRATION">ADMINISTRATION</option>
                <option value="ACADEMIC">ACADEMIC</option>
                <option value="TECHNICAL">TECHNICAL</option>
                <option value="GENERAL">GENERAL</option>
              </select>
              <select
                value={postTrack}
                onChange={(e) => setPostTrack(e.target.value as CommunicationTrackScope)}
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs"
              >
                <option value="ALL">ALL</option>
                <option value="NEET_UG">NEET-UG</option>
                <option value="IMAT">IMAT</option>
              </select>
            </div>
            <textarea
              rows={3}
              required
              minLength={5}
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              placeholder="Message *"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700"
            >
              Add Community Thread
            </button>
          </form>

          <div className="lg:col-span-8 space-y-3">
            {posts.map((p) => (
              <div
                key={p.id}
                className="bg-white rounded-xl border border-slate-200 p-4 space-y-2 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-black text-slate-900">{p.title}</div>
                    <div className="text-slate-500">
                      {p.category} &bull; {p.authorName} ({p.authorRole})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      runAction(async () => {
                        await apiClient.deleteCommunityPost(p.id);
                        queryClient.invalidateQueries({ queryKey: ["community-posts"] });
                      }, "Deleted community chat thread.")
                    }
                    className="p-1.5 rounded-lg text-red-600 hover:bg-red-50 border border-red-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {p.replies.length > 0 && (
                  <div className="pl-3 border-l-2 border-slate-200 space-y-1.5">
                    {p.replies.map((rep) => (
                      <div
                        key={rep.id}
                        className="flex items-center justify-between gap-2 bg-slate-50 p-2 rounded-lg"
                      >
                        <div>
                          <span className="font-bold">{rep.authorName}:</span> {rep.body}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            runAction(async () => {
                              await apiClient.deleteCommunityReply(p.id, rep.id);
                              queryClient.invalidateQueries({ queryKey: ["community-posts"] });
                            }, "Deleted chat message.")
                          }
                          className="p-1 rounded text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
