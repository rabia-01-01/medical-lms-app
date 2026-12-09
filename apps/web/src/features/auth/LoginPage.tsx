import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../shared/context/AuthContext";
import { supabase, isSupabaseConfigured } from "../../shared/auth/supabase";
import { apiClient, type ClientUserRole } from "../../shared/api/client";
import { Activity, Mail, Lock, Globe, ShieldCheck, GraduationCap } from "lucide-react";

export const LoginPage: React.FC = () => {
  const { login, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || "/dashboard";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSubmitting(true);

    try {
      if (isSupabaseConfigured) {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      } else {
        await login(email);
      }
      navigate(from, { replace: true });
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Failed to sign in. Please verify your credentials.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoTrack: "NEET_UG" | "IMAT") => {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const isNeet = demoTrack === "NEET_UG";
      const userId = isNeet ? "usr-demo-neet" : "usr-demo-imat";
      const userEmail = isNeet ? "neet.aspirant@medprep.app" : "imat.aspirant@medprep.app";
      const userFullName = isNeet ? "NEET Aspirant (Rahul)" : "IMAT Aspirant (Marco)";

      const demoUser = {
        id: userId,
        email: userEmail,
        fullName: userFullName,
        phone: "+91 9876543210",
        avatarPath: null,
        preferredInterfaceLanguage: "en",
        role: "STUDENT" as const,
        status: "ACTIVE" as const,
        activeTracks: [demoTrack],
        examAccesses: [
          {
            id: `acc-demo-${demoTrack.toLowerCase()}`,
            profileId: userId,
            examTrackId: isNeet ? "trk-neet-ug-001" : "trk-imat-002",
            examTrackCode: demoTrack,
            examVersionId: isNeet ? "ver-neet-2026" : "ver-imat-2026",
            examYear: 2026,
            accessSource: "PERSONAL" as const,
            institutionId: null,
            status: "ACTIVE" as const,
            validFrom: new Date().toISOString(),
            validUntil: null,
          },
        ],
        memberships: [],
      };

      localStorage.setItem("medprep_active_track", demoTrack);
      localStorage.setItem(
        isNeet ? "medprep_demo_user_NEET" : "medprep_demo_user_IMAT",
        JSON.stringify(demoUser),
      );
      localStorage.setItem("medprep_demo_user", JSON.stringify(demoUser));

      apiClient.setToken(userId);
      apiClient.setRole("STUDENT");
      try {
        await apiClient.selectExamTrack({ trackCode: demoTrack, examYear: 2026 });
      } catch {
        // Continue if offline
      }

      await login(userEmail, userId, demoTrack, "STUDENT");
      navigate("/dashboard", { replace: true });
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMsg(err.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStaffLogin = async (role: "FACULTY" | "PLATFORM_ADMIN") => {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      const isAdmin = role === "PLATFORM_ADMIN";
      const userId = isAdmin ? "usr-demo-admin" : "usr-demo-faculty";
      const userEmail = isAdmin ? "admin@medprep.app" : "faculty@apex.medprep.app";
      const userFullName = isAdmin ? "Platform & Academic Admin" : "Dr. Ananya Sharma (Faculty)";
      const clientRole: ClientUserRole = isAdmin ? "PLATFORM_ADMIN" : "FACULTY";

      const staffUser = {
        id: userId,
        email: userEmail,
        fullName: userFullName,
        phone: "+91 9876543210",
        avatarPath: null,
        preferredInterfaceLanguage: "en",
        role: clientRole,
        status: "ACTIVE" as const,
        activeTracks: ["NEET_UG" as const, "IMAT" as const],
        examAccesses: [
          {
            id: "acc-priv-neet",
            profileId: userId,
            examTrackId: "trk-neet-ug-001",
            examTrackCode: "NEET_UG" as const,
            examVersionId: "ver-neet-2026",
            examYear: 2026,
            accessSource: "INSTITUTION" as const,
            institutionId: "inst-apex-medical",
            status: "ACTIVE" as const,
            validFrom: new Date().toISOString(),
            validUntil: null,
          },
          {
            id: "acc-priv-imat",
            profileId: userId,
            examTrackId: "trk-imat-002",
            examTrackCode: "IMAT" as const,
            examVersionId: "ver-imat-2026",
            examYear: 2026,
            accessSource: "INSTITUTION" as const,
            institutionId: "inst-apex-medical",
            status: "ACTIVE" as const,
            validFrom: new Date().toISOString(),
            validUntil: null,
          },
        ],
        memberships: [
          {
            id: "mem-apex-01",
            institutionId: "inst-apex-medical",
            institutionName: "Apex Medical Academy",
            institutionSlug: "apex-medical-academy",
            role: (isAdmin ? "INSTITUTE_ADMIN" : "FACULTY") as "INSTITUTE_ADMIN" | "FACULTY",
            status: "ACTIVE" as const,
            joinedAt: new Date().toISOString(),
          },
        ],
      };

      localStorage.setItem("medprep_active_track", "NEET_UG");
      localStorage.setItem(
        isAdmin ? "medprep_demo_user_ADMIN" : "medprep_demo_user_FACULTY",
        JSON.stringify(staffUser),
      );

      await login(userEmail, userId, "NEET_UG", clientRole);
      navigate("/resources", { replace: true });
    } catch (err: unknown) {
      if (err instanceof Error) {
        setErrorMsg(err.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <Link to="/" className="flex items-center justify-center gap-2.5">
          <img
            src="/logo.jpg"
            alt="MedPrep Logo"
            className="h-11 w-11 rounded-xl object-cover border border-amber-200 bg-white shadow-sm"
          />
          <span className="text-2xl font-black tracking-tight text-slate-900">
            Med<span className="text-emerald-600">Prep</span>
          </span>
        </Link>
        <h2 className="mt-4 text-center text-2xl font-extrabold text-slate-900">
          Sign in to your account
        </h2>
        <p className="mt-1 text-center text-xs text-slate-600">
          Exclusive Preparation for NEET-UG &amp; IMAT Aspirants
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-2xl sm:px-10">
          {errorMsg && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
              {errorMsg}
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Email address</label>
              <div className="mt-1 relative rounded-lg shadow-2xs">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="block w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <div className="mt-1 relative rounded-lg shadow-2xs">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="block w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isLoading}
              className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-xl shadow-xs text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 focus:outline-hidden focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 disabled:opacity-50 transition-colors"
            >
              {isSubmitting ? "Signing In..." : "Sign In"}
            </button>
          </form>

          {/* Quick Evaluator Student Access */}
          <div className="mt-6 pt-6 border-t border-slate-100 space-y-4">
            <div>
              <div className="text-center text-xs font-semibold text-slate-500 mb-2.5">
                Student Quick-Access:
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleDemoLogin("NEET_UG")}
                  className="py-2.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 rounded-xl text-xs font-bold border border-emerald-300 transition-all flex items-center justify-center gap-1.5 shadow-2xs"
                >
                  <Activity className="h-4 w-4 text-emerald-700" />
                  NEET-UG Track
                </button>
                <button
                  type="button"
                  onClick={() => handleDemoLogin("IMAT")}
                  className="py-2.5 px-3 bg-blue-50 hover:bg-blue-100 text-blue-900 rounded-xl text-xs font-bold border border-blue-300 transition-all flex items-center justify-center gap-1.5 shadow-2xs"
                >
                  <Globe className="h-4 w-4 text-blue-700" />
                  IMAT Track
                </button>
              </div>
            </div>

            {/* Faculty & Admin Document Upload Access */}
            <div>
              <div className="text-center text-xs font-semibold text-slate-500 mb-2.5">
                Faculty &amp; Admin Portal (Upload &amp; Publish):
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleStaffLogin("FACULTY")}
                  className="py-2 px-3 bg-purple-50 hover:bg-purple-100 text-purple-900 rounded-xl text-xs font-bold border border-purple-300 transition-all flex items-center justify-center gap-1.5 shadow-2xs"
                >
                  <GraduationCap className="h-4 w-4 text-purple-700" />
                  Faculty Login
                </button>
                <button
                  type="button"
                  onClick={() => handleStaffLogin("PLATFORM_ADMIN")}
                  className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-xl text-xs font-bold border border-slate-300 transition-all flex items-center justify-center gap-1.5 shadow-2xs"
                >
                  <ShieldCheck className="h-4 w-4 text-slate-700" />
                  Admin Login
                </button>
              </div>
            </div>
          </div>

          <div className="mt-6 text-center text-xs text-slate-600">
            Don't have an account?{" "}
            <Link to="/register" className="font-bold text-emerald-600 hover:text-emerald-700">
              Create an account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
