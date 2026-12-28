import React, { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import type { ExamTrackCode, PortalSignupRole } from "@MedPrep/api-contracts";
import { useAuth } from "../../shared/context/AuthContext";
import {
  supabase,
  isSupabaseConfigured,
  isGoogleOAuthEnabled,
} from "../../shared/auth/supabase";
import { apiClient, type ClientUserRole } from "../../shared/api/client";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ChevronDown,
  Eye,
  EyeOff,
  Globe,
  GraduationCap,
  Lock,
  Mail,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  UserX,
} from "lucide-react";

interface UnifiedAuthPortalProps {
  defaultTab?: "SIGN_IN" | "REGISTER";
}

type PortalView = "SIGN_IN" | "REGISTER" | "FORGOT_PASSWORD" | "DELETE_ACCOUNT" | "GOOGLE_PICKER";

const GoogleIcon: React.FC = () => (
  <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

const DEMO_ACCOUNTS: Array<{
  id: string;
  email: string;
  fullName: string;
  role: ClientUserRole;
  label: string;
  tracks: ExamTrackCode[];
  referralCode?: string | null;
}> = [
  {
    id: "usr-demo-neet",
    email: "neet.aspirant@medprep.app",
    fullName: "NEET Aspirant (Rahul)",
    role: "STUDENT",
    label: "NEET Student",
    tracks: ["NEET_UG"],
  },
  {
    id: "usr-demo-imat",
    email: "imat.aspirant@medprep.app",
    fullName: "IMAT Aspirant (Marco)",
    role: "STUDENT",
    label: "IMAT Student",
    tracks: ["IMAT"],
  },
  {
    id: "usr-demo-faculty",
    email: "faculty@apex.medprep.app",
    fullName: "Dr. Ananya Sharma (Faculty)",
    role: "FACULTY",
    label: "Faculty",
    tracks: ["NEET_UG", "IMAT"],
  },
  {
    id: "usr-demo-consultant",
    email: "consultant@medprep.app",
    fullName: "Priya Nair (Consultant Agent)",
    role: "CONSULTANT_AGENT",
    label: "Consultant",
    tracks: ["NEET_UG", "IMAT"],
    referralCode: "APEX2026",
  },
  {
    id: "usr-demo-admin",
    email: "admin@medprep.app",
    fullName: "Platform & Academic Admin",
    role: "PLATFORM_ADMIN",
    label: "Admin",
    tracks: ["NEET_UG", "IMAT"],
  },
];

export const UnifiedAuthPortal: React.FC<UnifiedAuthPortalProps> = ({ defaultTab = "SIGN_IN" }) => {
  const { login, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [view, setView] = useState<PortalView>(defaultTab === "REGISTER" ? "REGISTER" : "SIGN_IN");
  const [regStep, setRegStep] = useState<1 | 2 | 3>(1);
  const [adminSetupAvailable, setAdminSetupAvailable] = useState<boolean>(true);
  const [showDemoTray, setShowDemoTray] = useState<boolean>(false);

  // Sign-In state
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const searchParams = new URLSearchParams(window.location.search);
    return (
      hashParams.get("error_description") ||
      searchParams.get("error_description") ||
      hashParams.get("error") ||
      searchParams.get("error") ||
      null
    );
  });
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [googleEmail, setGoogleEmail] = useState("");

  // Multi-step Registration state
  const [selectedRole, setSelectedRole] = useState<PortalSignupRole>("STUDENT");
  const [regFullName, setRegFullName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regTargetExam, setRegTargetExam] = useState<"" | "NEET_UG" | "IMAT" | "BOTH">("");
  const [regDepartment, setRegDepartment] = useState("");
  const [regInstitutionTitle, setRegInstitutionTitle] = useState("");
  const [regSpecialization, setRegSpecialization] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regReferralCode, setRegReferralCode] = useState("");

  // Forgot Password / Delete Account state
  const [resetMode, setResetMode] = useState<"REQUEST" | "CODE">("REQUEST");
  const [resetEmail, setResetEmail] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [issuedResetCode, setIssuedResetCode] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const [deleteEmail, setDeleteEmail] = useState("");
  const [deletePassword, setDeletePassword] = useState("");

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || "/dashboard";

  useEffect(() => {
    if (!localStorage.getItem("medprep_fresh_start_reset_v2")) {
      try {
        localStorage.setItem("medprep_admin_users", "[]");
        localStorage.setItem("medprep_fallback_passwords_v1", "{}");
        localStorage.setItem("medprep_reset_requests_v1", "[]");
        localStorage.setItem("medprep_reset_codes_v1", "{}");
        localStorage.setItem(
          "medprep_deleted_admin_user_emails_v1",
          JSON.stringify([
            "admin@medprep.app",
            "faculty@apex.medprep.app",
            "consultant@medprep.app",
            "neet.aspirant@medprep.app",
            "imat.aspirant@medprep.app",
          ]),
        );
        localStorage.removeItem("medprep_active_session_user");
        localStorage.removeItem("medprep_auth_token");
        localStorage.removeItem("medprep_user_role");
        localStorage.removeItem("medprep_active_track");
        localStorage.removeItem("medprep_initial_admin_registered");
        localStorage.setItem("medprep_fresh_start_reset_v2", "true");
      } catch {
        // ignore storage cleanup errors
      }
    }

    apiClient
      .getAdminSetupStatus()
      .then((res) => setAdminSetupAvailable(res.adminSetupAvailable))
      .catch(() => {
        const localDone = localStorage.getItem("medprep_initial_admin_registered") === "true";
        setAdminSetupAvailable(!localDone);
      });
  }, []);

  const signInAccountSession = async (preset: {
    id: string;
    email: string;
    fullName: string;
    role: ClientUserRole;
    tracks: ExamTrackCode[];
    referralCode?: string | null;
  }) => {
    const primaryTrack = preset.tracks[0] || "NEET_UG";
    const sessionUser = {
      id: preset.id,
      email: preset.email,
      fullName: preset.fullName,
      phone: null,
      avatarPath: null,
      preferredInterfaceLanguage: "en",
      role: preset.role,
      referralCode: preset.referralCode ?? null,
      status: "ACTIVE" as const,
      activeTracks: preset.tracks.length > 0 ? preset.tracks : ["NEET_UG" as const],
      examAccesses: (preset.tracks.length > 0 ? preset.tracks : ["NEET_UG" as const]).map(
        (trk) => ({
          id: `acc-${preset.id}-${trk.toLowerCase()}`,
          profileId: preset.id,
          examTrackId: trk === "NEET_UG" ? "trk-neet-ug-001" : "trk-imat-002",
          examTrackCode: trk,
          examVersionId: trk === "NEET_UG" ? "ver-neet-2026" : "ver-imat-2026",
          examYear: 2026,
          accessSource:
            preset.role === "STUDENT" ? ("PERSONAL" as const) : ("INSTITUTION" as const),
          institutionId: preset.role === "STUDENT" ? null : "inst-apex-medical",
          status: "ACTIVE" as const,
          validFrom: new Date().toISOString(),
          validUntil: null,
        }),
      ),
      memberships: [],
    };
    localStorage.setItem("medprep_active_session_user", JSON.stringify(sessionUser));
    localStorage.setItem("medprep_active_track", primaryTrack);
    await login(preset.email, preset.id, primaryTrack, preset.role);
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);

    const trimmedEmail = email.trim();
    try {
      let signedInViaSupabase = false;
      if (isSupabaseConfigured) {
        try {
          const { data, error } = await supabase.auth.signInWithPassword({
            email: trimmedEmail,
            password,
          });
          if (!error && data.session) {
            const meta = data.session.user.user_metadata || {};
            const metaRole = (meta.role as ClientUserRole | undefined) || "STUDENT";
            const metaTrack = meta.exam_track as string | undefined;
            const track: ExamTrackCode = metaTrack === "IMAT" ? "IMAT" : "NEET_UG";
            await login(trimmedEmail, data.session.access_token, track, metaRole);
            signedInViaSupabase = true;
          } else if (
            error &&
            !error.message.toLowerCase().includes("fetch") &&
            !error.message.toLowerCase().includes("network")
          ) {
            // Fall through to apiClient credentials so seeded/local portal accounts still work
            signedInViaSupabase = false;
          }
        } catch {
          signedInViaSupabase = false;
        }
      }

      if (!signedInViaSupabase) {
        const session = await apiClient.loginWithCredentials({
          email: trimmedEmail,
          password,
        });
        const role = (session.user.role || "STUDENT") as ClientUserRole;
        const track: ExamTrackCode = session.user.activeTracks[0] || "NEET_UG";
        localStorage.setItem("medprep_active_session_user", JSON.stringify(session.user));
        await login(session.user.email, session.token, track, role);
      }

      navigate(from, { replace: true });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Invalid email or password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleQuickDemoSignIn = async (preset: (typeof DEMO_ACCOUNTS)[number]) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);
    try {
      await signInAccountSession(preset);
      navigate("/dashboard", { replace: true });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to sign in.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignInClick = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);
    try {
      if (isSupabaseConfigured) {
        const googleReady = await isGoogleOAuthEnabled();
        if (googleReady) {
          const { error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: `${window.location.origin}/dashboard` },
          });
          if (!error) return;
        }
      }
      setView("GOOGLE_PICKER");
    } catch {
      setView("GOOGLE_PICKER");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleEmailContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = googleEmail.trim().toLowerCase();
    if (!trimmed.includes("@")) {
      setErrorMsg("Please enter a valid Google email address.");
      return;
    }
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const displayName = trimmed
        .split("@")[0]
        .replace(/[._-]+/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
      await signInAccountSession({
        id: `usr-google-${trimmed.replace(/[^a-z0-9]/g, "-")}`,
        email: trimmed,
        fullName: displayName || "Google Learner",
        role: "STUDENT",
        tracks: ["NEET_UG"],
      });
      navigate("/dashboard", { replace: true });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not sign in with Google.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openSignUpWizard = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setSelectedRole("STUDENT");
    setRegStep(1);
    setView("REGISTER");
  };

  const openOneTimeAdminRegistration = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!adminSetupAvailable) {
      setErrorMsg("Initial Administrator setup has already been completed and is now disabled.");
      return;
    }
    setSelectedRole("PLATFORM_ADMIN");
    setRegStep(2);
    setView("REGISTER");
  };

  const handlePersonalInfoContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (regFullName.trim().length < 2) {
      setErrorMsg("Please enter your full name.");
      return;
    }
    if (!regEmail.trim().includes("@")) {
      setErrorMsg("Please enter a valid official email address.");
      return;
    }
    if (selectedRole === "STUDENT" && !regTargetExam) {
      setErrorMsg("Please select your Target Competitive Exam.");
      return;
    }
    setRegStep(3);
  };

  const handleCompleteRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (regPassword.length < 6) {
      setErrorMsg("Password must be at least 6 characters.");
      return;
    }
    if (regPassword !== regConfirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    try {
      const examTrack: "NEET_UG" | "IMAT" | "BOTH" =
        selectedRole === "STUDENT" && regTargetExam ? regTargetExam : "BOTH";

      if (isSupabaseConfigured) {
        try {
          const { data, error } = await supabase.auth.signUp({
            email: regEmail.trim(),
            password: regPassword,
            options: {
              data: {
                full_name: regFullName.trim(),
                phone: regPhone.trim() || null,
                role: selectedRole,
                exam_track: examTrack,
                department: selectedRole === "FACULTY" ? regDepartment.trim() || null : null,
                institution_title:
                  selectedRole === "PLATFORM_ADMIN" ? regInstitutionTitle.trim() || null : null,
                specialization:
                  selectedRole === "CONSULTANT_AGENT" ? regSpecialization.trim() || null : null,
                referral_code:
                  selectedRole === "CONSULTANT_AGENT" && regReferralCode.trim()
                    ? regReferralCode.trim().toUpperCase()
                    : null,
              },
            },
          });

          if (error) {
            const msg = error.message.toLowerCase();
            const isDomainOrNetworkIssue =
              msg.includes("fetch") ||
              msg.includes("network") ||
              msg.includes("is invalid") ||
              msg.includes("rate limit") ||
              msg.includes("not allowed");
            if (!isDomainOrNetworkIssue) {
              throw error;
            }
          } else if (data.session) {
            if (selectedRole === "PLATFORM_ADMIN") {
              localStorage.setItem("medprep_initial_admin_registered", "true");
              setAdminSetupAvailable(false);
            }
            const track: ExamTrackCode = examTrack === "IMAT" ? "IMAT" : "NEET_UG";
            await login(regEmail.trim(), data.session.access_token, track, selectedRole);
            navigate("/dashboard", { replace: true });
            return;
          } else if (data.user) {
            if (selectedRole === "PLATFORM_ADMIN") {
              localStorage.setItem("medprep_initial_admin_registered", "true");
              setAdminSetupAvailable(false);
            }
            setEmail(regEmail.trim());
            setView("SIGN_IN");
            setSuccessMsg(
              "Account created in Supabase! Please check your email to confirm your account, then sign in.",
            );
            return;
          }
        } catch (supaErr: unknown) {
          const msg = supaErr instanceof Error ? supaErr.message.toLowerCase() : "";
          const isDomainOrNetworkIssue =
            msg.includes("fetch") ||
            msg.includes("network") ||
            msg.includes("is invalid") ||
            msg.includes("rate limit") ||
            msg.includes("not allowed");
          if (supaErr instanceof Error && !isDomainOrNetworkIssue) {
            throw supaErr;
          }
        }
      }

      const session = await apiClient.portalSignup({
        fullName: regFullName.trim(),
        email: regEmail.trim(),
        password: regPassword,
        phone: regPhone.trim() || null,
        role: selectedRole,
        examTrack,
        department: selectedRole === "FACULTY" ? regDepartment.trim() || null : null,
        institutionTitle:
          selectedRole === "PLATFORM_ADMIN" ? regInstitutionTitle.trim() || null : null,
        specialization:
          selectedRole === "CONSULTANT_AGENT" ? regSpecialization.trim() || null : null,
        referralCode:
          selectedRole === "CONSULTANT_AGENT" && regReferralCode.trim()
            ? regReferralCode.trim().toUpperCase()
            : null,
      });

      if (selectedRole === "PLATFORM_ADMIN") {
        setAdminSetupAvailable(false);
      }

      const role = (session.user.role || selectedRole) as ClientUserRole;
      const track: ExamTrackCode = session.user.activeTracks[0] || "NEET_UG";
      localStorage.setItem("medprep_active_session_user", JSON.stringify(session.user));
      await login(session.user.email, session.token, track, role);
      navigate("/dashboard", { replace: true });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not complete registration.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestResetCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIssuedResetCode(null);
    setIsSubmitting(true);
    try {
      let sentSupabaseEmail = false;
      if (isSupabaseConfigured) {
        try {
          const { error } = await supabase.auth.resetPasswordForEmail(resetEmail.trim(), {
            redirectTo: `${window.location.origin}/login`,
          });
          if (!error) sentSupabaseEmail = true;
        } catch {
          // Ignore Supabase error and still try backend 1-time reset code
        }
      }

      const res = await apiClient.requestPasswordReset({ email: resetEmail.trim() });
      setIssuedResetCode(res.resetCode);
      setResetCode(res.resetCode);
      setResetMode("CODE");
      setSuccessMsg(
        sentSupabaseEmail
          ? `Reset email sent via Supabase AND 1-time reset code generated: ${res.resetCode}`
          : `1-time reset code generated: ${res.resetCode}. Enter it below with your new password.`,
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not request password reset.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);
    try {
      await apiClient.completeBackendPasswordReset({
        email: resetEmail.trim(),
        code: resetCode.trim().toUpperCase(),
        newPassword: resetPassword,
      });
      setEmail(resetEmail.trim());
      setPassword(resetPassword);
      setResetPassword("");
      setResetCode("");
      setIssuedResetCode(null);
      setResetMode("REQUEST");
      setView("SIGN_IN");
      setSuccessMsg("Password updated safely. You can now sign in with your new password.");
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to reset password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);
    const trimmedEmail = deleteEmail.trim();
    try {
      let deletedLocally = false;
      try {
        await apiClient.deleteOwnAccount({
          email: trimmedEmail,
          password: deletePassword,
        });
        deletedLocally = true;
      } catch (localErr) {
        if (!isSupabaseConfigured) {
          throw localErr;
        }
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password: deletePassword,
        });
        if (error || !data.user) {
          throw localErr;
        }
        await supabase.auth.signOut();
      }

      if (deletedLocally || isSupabaseConfigured) {
        localStorage.removeItem("medprep_initial_admin_registered");
        const status = await apiClient
          .getAdminSetupStatus()
          .catch(() => ({ adminSetupAvailable: true }));
        setAdminSetupAvailable(status.adminSetupAvailable);
      }

      setDeleteEmail("");
      setDeletePassword("");
      setView("SIGN_IN");
      setSuccessMsg(
        "Account removed from the portal. Initial Admin Registration is available again if no portal admin remains.",
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not delete account.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const roleCards: Array<{
    role: PortalSignupRole;
    title: string;
    description: string;
    badge?: string;
    disabled?: boolean;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      role: "STUDENT",
      title: "Medical Aspirant (Student)",
      description: "NEET & IMAT exam prep, DPPs, mocks & lecture notes",
      icon: GraduationCap,
    },
    {
      role: "FACULTY",
      title: "Faculty & Medical Doctor",
      description: "Create curriculum, author medical questions & upload resources",
      icon: Stethoscope,
    },
    {
      role: "PLATFORM_ADMIN",
      title: "Academy Administrator",
      badge: adminSetupAvailable ? "FIRST-TIME SETUP" : "SETUP COMPLETE",
      disabled: !adminSetupAvailable,
      description: "First-time setup: approve users & manage batches, courses & resources",
      icon: ShieldCheck,
    },
    {
      role: "CONSULTANT_AGENT",
      title: "Consultant Agent (Study Abroad)",
      description:
        "Passport, HRD, Apostille, Scholarship docs, Universitaly & IMAT verification",
      icon: Briefcase,
    },
  ];

  const inputClass =
    "block w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#6D5DF6] focus:border-[#6D5DF6] transition-colors [&:-webkit-autofill]:shadow-[0_0_0_100px_#F8FAFC_inset] [&:-webkit-autofill]:[-webkit-text-fill-color:#0F172A]";

  const iconInputClass =
    "block w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#6D5DF6] focus:border-[#6D5DF6] transition-colors [&:-webkit-autofill]:shadow-[0_0_0_100px_#F8FAFC_inset] [&:-webkit-autofill]:[-webkit-text-fill-color:#0F172A]";

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col items-center justify-center py-6 px-4">
      <div className="w-full max-w-[380px] bg-white border border-slate-200 rounded-2xl shadow-lg shadow-slate-200/60 p-5 sm:p-6">
        {/* Global Status Alerts */}
        {errorMsg && (
          <div className="mb-3.5 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium leading-snug">
            {errorMsg}
          </div>
        )}
        {successMsg && (
          <div className="mb-3.5 p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-medium flex items-center gap-2 leading-snug">
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* SCREEN: SIGN IN */}
        {view === "SIGN_IN" && (
          <div>
            <Link to="/" className="block w-fit mx-auto">
              <img
                src="/logo.jpg"
                alt="Sultanat e Italia Medica Logo"
                className="h-14 w-14 rounded-full object-cover border-2 border-[#D4A853]/80 bg-white shadow-sm"
              />
            </Link>

            <h1 className="mt-2.5 text-center text-lg font-bold tracking-tight text-slate-900">
              Sultanat e Italia Medica
            </h1>
            <p className="mt-0.5 text-center text-[11px] text-slate-500">
              Medical Competitive Exam LMS &bull; Portal Access
            </p>

            <form className="mt-4 space-y-2.5" onSubmit={handleSignInSubmit}>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="h-3.5 w-3.5" />
                </div>
                <input
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email address"
                  aria-label="Email address"
                  className={iconInputClass}
                />
              </div>

              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Lock className="h-3.5 w-3.5" />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  aria-label="Password"
                  className={`${iconInputClass} pr-9`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>

              <div className="flex items-center justify-between pt-0.5 pb-1">
                <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#6D5DF6]" />
                  <span>Supabase Secured</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setSuccessMsg(null);
                    setResetEmail(email);
                    setView("FORGOT_PASSWORD");
                  }}
                  className="text-[11px] font-medium text-[#6D5DF6] hover:text-[#5B4CE0] transition-colors cursor-pointer"
                >
                  Forgot Password?
                </button>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || isLoading}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#6D5DF6] to-[#8B5CF6] hover:from-[#5D4CE6] hover:to-[#7B4BE6] disabled:opacity-50 transition-all shadow-md shadow-[#6D5DF6]/20 cursor-pointer"
              >
                {isSubmitting ? "Signing In..." : "Sign In"}
              </button>
            </form>

            {/* OR CONTINUE WITH */}
            <div className="my-3.5 flex items-center gap-2.5">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-[10px] font-semibold tracking-wider text-slate-400">
                OR CONTINUE WITH
              </span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <button
              type="button"
              onClick={handleGoogleSignInClick}
              disabled={isSubmitting || isLoading}
              className="w-full py-2 px-4 rounded-xl text-xs font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-200 disabled:opacity-50 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <GoogleIcon />
              <span>Sign in with Google</span>
            </button>

            {/* NEW TO THE PORTAL? */}
            <div className="my-3.5 flex items-center gap-2.5">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-[10px] font-semibold tracking-wider text-slate-400">
                NEW TO THE PORTAL?
              </span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={openSignUpWizard}
                className="w-full py-2 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-xs font-medium text-slate-800 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5 text-[#6D5DF6]" />
                <span>Sign Up</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setDeleteEmail(email);
                  setView("DELETE_ACCOUNT");
                }}
                className="w-full py-2 px-3 rounded-xl bg-rose-50 hover:bg-rose-100/70 border border-rose-200 text-xs font-medium text-rose-700 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <UserX className="h-3.5 w-3.5 text-rose-600" />
                <span>Delete Account</span>
              </button>

              <button
                type="button"
                onClick={openOneTimeAdminRegistration}
                disabled={!adminSetupAvailable}
                className="w-full py-2 px-3 rounded-xl bg-indigo-50/70 hover:bg-indigo-100/70 disabled:opacity-50 border border-indigo-200 text-xs font-medium text-indigo-950 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#6D5DF6]" />
                <span>Admin Registration</span>
                <span className="px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[9px] font-bold tracking-wide">
                  {adminSetupAvailable ? "ONE-TIME SETUP" : "COMPLETED"}
                </span>
              </button>
            </div>

            <p className="mt-3 text-center text-[10px] text-slate-500 leading-snug">
              Available once for initial Administrator setup. Automatically disabled after
              registration.
            </p>
          </div>
        )}

        {/* SCREEN: REGISTRATION WIZARD (3 STEPS) */}
        {view === "REGISTER" && (
          <div>
            {/* 3-Segment Progress Bar */}
            <div className="grid grid-cols-3 gap-2 mb-4">
              <div className="h-1 rounded-full bg-gradient-to-r from-[#6D5DF6] to-[#8B5CF6]" />
              <div
                className={`h-1 rounded-full transition-colors ${
                  regStep >= 2
                    ? "bg-gradient-to-r from-[#6D5DF6] to-[#8B5CF6]"
                    : "bg-slate-200"
                }`}
              />
              <div
                className={`h-1 rounded-full transition-colors ${
                  regStep >= 3
                    ? "bg-gradient-to-r from-[#6D5DF6] to-[#8B5CF6]"
                    : "bg-slate-200"
                }`}
              />
            </div>

            {/* STEP 1: SELECT YOUR ROLE */}
            {regStep === 1 && (
              <div>
                <h1 className="text-base font-bold text-slate-900">Select Your Role</h1>
                <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">
                  Administrator setup is available for the first Admin only. Students, Faculty, and
                  Consultants require Admin approval.
                </p>

                <div className="mt-3.5 space-y-2.5">
                  {roleCards.map((card) => {
                    const Icon = card.icon;
                    const isSelected = selectedRole === card.role;
                    return (
                      <button
                        key={card.role}
                        type="button"
                        disabled={card.disabled}
                        onClick={() => {
                          setErrorMsg(null);
                          setSelectedRole(card.role);
                        }}
                        className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-3 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          isSelected
                            ? "bg-indigo-50/70 border-[#6D5DF6] shadow-[0_0_0_1px_rgba(109,93,246,0.25)]"
                            : "bg-slate-50 border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div
                          className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected
                              ? "bg-[#6D5DF6] text-white"
                              : "bg-white border border-slate-200 text-[#6D5DF6]"
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-semibold text-slate-900">
                              {card.title}
                            </span>
                            {card.badge && (
                              <span className="px-1.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-[9px] font-bold tracking-wide">
                                {card.badge}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[10.5px] text-slate-500 leading-snug">
                            {card.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setRegStep(2);
                  }}
                  className="mt-4 w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#6D5DF6] to-[#8B5CF6] hover:from-[#5D4CE6] hover:to-[#7B4BE6] transition-all flex items-center justify-center gap-1.5 shadow-md shadow-[#6D5DF6]/20 cursor-pointer"
                >
                  <span>Continue</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg(null);
                    setView("SIGN_IN");
                  }}
                  className="mt-2.5 w-full text-center text-[11px] text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  &larr; Back to Sign In
                </button>
              </div>
            )}

            {/* STEP 2: PERSONAL INFORMATION */}
            {regStep === 2 && (
              <form onSubmit={handlePersonalInfoContinue}>
                <h1 className="text-base font-bold text-slate-900">Personal Information</h1>
                <p className="mt-1 text-[11px] text-slate-500">
                  Please provide your official contact details.
                </p>

                <div className="mt-3.5 space-y-2.5">
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={regFullName}
                    onChange={(e) => setRegFullName(e.target.value)}
                    placeholder="Full Name *"
                    aria-label="Full Name"
                    className={inputClass}
                  />

                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    placeholder="Email Address *"
                    aria-label="Email Address"
                    className={inputClass}
                  />

                  <input
                    type="tel"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="Phone Number (e.g. +91 / +39)"
                    aria-label="Phone Number"
                    className={inputClass}
                  />

                  {selectedRole === "STUDENT" && (
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        Target Competitive Exam
                      </label>
                      <div className="relative">
                        <select
                          value={regTargetExam}
                          onChange={(e) =>
                            setRegTargetExam(e.target.value as "" | "NEET_UG" | "IMAT" | "BOTH")
                          }
                          aria-label="Target Competitive Exam"
                          className={`${inputClass} appearance-none pr-8`}
                        >
                          <option value="">Select Target Exam</option>
                          <option value="NEET_UG">NEET-UG (India)</option>
                          <option value="IMAT">IMAT (Italy &amp; EU)</option>
                          <option value="BOTH">Both (NEET-UG &amp; IMAT)</option>
                        </select>
                        <ChevronDown className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  )}

                  {selectedRole === "FACULTY" && (
                    <input
                      type="text"
                      value={regDepartment}
                      onChange={(e) => setRegDepartment(e.target.value)}
                      placeholder="Department (e.g. Anatomy, Physiology, Chemistry)"
                      aria-label="Department"
                      className={inputClass}
                    />
                  )}

                  {selectedRole === "PLATFORM_ADMIN" && (
                    <input
                      type="text"
                      value={regInstitutionTitle}
                      onChange={(e) => setRegInstitutionTitle(e.target.value)}
                      placeholder="Directorate / Institution Title (optional)"
                      aria-label="Directorate or Institution Title"
                      className={inputClass}
                    />
                  )}

                  {selectedRole === "CONSULTANT_AGENT" && (
                    <input
                      type="text"
                      value={regSpecialization}
                      onChange={(e) => setRegSpecialization(e.target.value)}
                      placeholder="Consultancy Specialization (e.g. Italy IMAT / HRD & Apostille)"
                      aria-label="Consultancy Specialization"
                      className={inputClass}
                    />
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setRegStep(1);
                    }}
                    className="py-2 px-3 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    className="py-2 px-3 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#6D5DF6] to-[#8B5CF6] hover:from-[#5D4CE6] hover:to-[#7B4BE6] transition-all shadow-md shadow-[#6D5DF6]/20 cursor-pointer"
                  >
                    Continue
                  </button>
                </div>
              </form>
            )}

            {/* STEP 3: ACCOUNT SECURITY */}
            {regStep === 3 && (
              <form onSubmit={handleCompleteRegistration}>
                <h1 className="text-base font-bold text-slate-900">Account Security</h1>
                <p className="mt-1 text-[11px] text-slate-500">
                  Set a password for {regEmail.trim() || "your portal account"}.
                </p>

                <div className="mt-3.5 space-y-2.5">
                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Password (min 6 characters) *"
                    aria-label="Password"
                    className={inputClass}
                  />

                  <input
                    type="password"
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    placeholder="Confirm Password *"
                    aria-label="Confirm Password"
                    className={inputClass}
                  />

                  {selectedRole === "CONSULTANT_AGENT" && (
                    <input
                      type="text"
                      value={regReferralCode}
                      onChange={(e) => setRegReferralCode(e.target.value.toUpperCase())}
                      placeholder="Referral Code (optional, e.g. APEX2026)"
                      aria-label="Referral Code"
                      className={`${inputClass} uppercase font-mono`}
                    />
                  )}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setRegStep(2);
                    }}
                    className="py-2 px-3 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="py-2 px-3 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#6D5DF6] to-[#8B5CF6] hover:from-[#5D4CE6] hover:to-[#7B4BE6] disabled:opacity-50 transition-all shadow-md shadow-[#6D5DF6]/20 cursor-pointer"
                  >
                    {isSubmitting ? "Creating..." : "Create Account"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* SCREEN: FORGOT PASSWORD */}
        {view === "FORGOT_PASSWORD" && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setResetMode("REQUEST");
                setView("SIGN_IN");
              }}
              className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="h-3 w-3" /> Back to Sign In
            </button>
            <div>
              <h1 className="text-base font-bold text-slate-900">Password Recovery</h1>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Request a 1-time reset code or complete your reset using a code.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setResetMode("REQUEST");
                }}
                className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  resetMode === "REQUEST"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Request Code
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setResetMode("CODE");
                }}
                className={`py-1.5 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  resetMode === "CODE"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                Use Reset Code
              </button>
            </div>

            {resetMode === "REQUEST" ? (
              <form onSubmit={handleRequestResetCode} className="space-y-2.5">
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="Registered Email Address *"
                  className={inputClass}
                />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#6D5DF6] to-[#8B5CF6] hover:from-[#5D4CE6] hover:to-[#7B4BE6] disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? "Generating..." : "Send Reset Code"}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-2.5">
                {issuedResetCode && (
                  <div className="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] text-indigo-900 flex items-center justify-between">
                    <span>1-Time Code:</span>
                    <code className="font-mono font-bold tracking-wider">{issuedResetCode}</code>
                  </div>
                )}
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="Registered Email Address *"
                  className={inputClass}
                />
                <input
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value.toUpperCase())}
                  placeholder="1-Time Reset Code (e.g. A1B2-C3D4) *"
                  className={`${inputClass} uppercase font-mono`}
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={resetPassword}
                  onChange={(e) => setResetPassword(e.target.value)}
                  placeholder="New Password (min 6 chars) *"
                  className={inputClass}
                />
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#6D5DF6] to-[#8B5CF6] hover:from-[#5D4CE6] hover:to-[#7B4BE6] disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? "Updating..." : "Update Password"}
                </button>
              </form>
            )}
          </div>
        )}

        {/* SCREEN: DELETE ACCOUNT */}
        {view === "DELETE_ACCOUNT" && (
          <form onSubmit={handleDeleteAccountSubmit} className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setView("SIGN_IN");
              }}
              className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="h-3 w-3" /> Back to Sign In
            </button>
            <div>
              <h1 className="text-base font-bold text-slate-900">Delete Account</h1>
              <p className="mt-0.5 text-[11px] text-slate-500">
                Confirm your email and password to permanently remove your portal account.
              </p>
            </div>
            <input
              type="email"
              required
              value={deleteEmail}
              onChange={(e) => setDeleteEmail(e.target.value)}
              placeholder="Account Email Address *"
              className={inputClass}
            />
            <input
              type="password"
              required
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Account Password *"
              className={inputClass}
            />
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-[#BE123C] hover:bg-[#9F1239] disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? "Deleting..." : "Confirm Account Deletion"}
            </button>
          </form>
        )}

        {/* SCREEN: GOOGLE QUICK CONTINUE (WHEN OAUTH NOT CONFIGURED) */}
        {view === "GOOGLE_PICKER" && (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setView("SIGN_IN");
              }}
              className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <ArrowLeft className="h-3 w-3" /> Back to Sign In
            </button>
            <div className="flex items-center gap-2">
              <GoogleIcon />
              <h1 className="text-base font-bold text-slate-900">Continue with Google</h1>
            </div>
            <p className="text-[11px] text-slate-500">
              Google OAuth is not enabled in Supabase Auth settings yet. Sign in with any Google
              email or choose a portal profile below:
            </p>
            <form onSubmit={handleGoogleEmailContinue} className="flex gap-2">
              <input
                type="email"
                required
                value={googleEmail}
                onChange={(e) => setGoogleEmail(e.target.value)}
                placeholder="your.name@gmail.com"
                aria-label="Google Email Address"
                className={inputClass}
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#6D5DF6] to-[#8B5CF6] hover:from-[#5D4CE6] hover:to-[#7B4BE6] shrink-0 cursor-pointer"
              >
                Continue
              </button>
            </form>
            <div className="space-y-1.5 pt-1">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.id}
                  type="button"
                  onClick={() => handleQuickDemoSignIn(acct)}
                  className="w-full text-left px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 flex items-center justify-between gap-2 text-xs cursor-pointer"
                >
                  <span className="font-medium text-slate-900 truncate">{acct.fullName}</span>
                  <span className="text-[10px] text-[#6D5DF6] shrink-0">{acct.email}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Subtle collapsible demo credentials helper below the card */}
      <div className="mt-3 w-full max-w-[380px] text-center">
        <button
          type="button"
          onClick={() => setShowDemoTray((prev) => !prev)}
          className="text-[10px] text-slate-500 hover:text-[#6D5DF6] transition-colors cursor-pointer"
        >
          {showDemoTray ? "Hide Demo Accounts" : "Quick Demo Accounts (Password: MedPrep@2026)"}
        </button>

        {showDemoTray && (
          <div className="mt-2 p-3 rounded-xl bg-white border border-slate-200 shadow-sm text-left space-y-2">
            <div className="text-[10px] text-slate-500">
              Click any seeded account to sign in directly or prefill credentials:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {DEMO_ACCOUNTS.map((acct) => (
                <button
                  key={acct.id}
                  type="button"
                  onClick={() => {
                    if (view === "SIGN_IN") {
                      setEmail(acct.email);
                      setPassword("MedPrep@2026");
                    } else {
                      handleQuickDemoSignIn(acct);
                    }
                  }}
                  className="px-2 py-1 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[10px] text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  {acct.tracks[0] === "NEET_UG" ? (
                    <Activity className="h-3 w-3 text-[#6D5DF6]" />
                  ) : (
                    <Globe className="h-3 w-3 text-[#6D5DF6]" />
                  )}
                  <span>{acct.label}</span>
                </button>
              ))}
            </div>
            <div className="text-[10px] text-slate-500">
              Default demo password: <code className="text-[#6D5DF6] font-semibold">MedPrep@2026</code>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
