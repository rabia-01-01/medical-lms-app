import React, { Suspense, lazy, useState } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "./shared/context/AuthContext";
import { AuthGuard } from "./router/AuthGuard";
import { ExamAccessGuard } from "./router/ExamAccessGuard";
import { RoleGuard } from "./router/RoleGuard";
import { LearnerLayout } from "./components/layout/LearnerLayout";

// Code-split pages for high performance
const LandingPage = lazy(() =>
  import("./features/public/LandingPage").then((m) => ({ default: m.LandingPage })),
);
const LoginPage = lazy(() =>
  import("./features/auth/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const RegisterPage = lazy(() =>
  import("./features/auth/RegisterPage").then((m) => ({ default: m.RegisterPage })),
);
const ExamSelectPage = lazy(() =>
  import("./features/exam-selection/ExamSelectPage").then((m) => ({ default: m.ExamSelectPage })),
);
const StudentDashboard = lazy(() =>
  import("./features/dashboard/StudentDashboard").then((m) => ({ default: m.StudentDashboard })),
);
const CurriculumPage = lazy(() =>
  import("./features/curriculum/CurriculumPage").then((m) => ({ default: m.CurriculumPage })),
);
const AssessmentsPage = lazy(() =>
  import("./features/assessments/AssessmentsPage").then((m) => ({ default: m.AssessmentsPage })),
);
const AnalyticsPage = lazy(() =>
  import("./features/analytics/AnalyticsPage").then((m) => ({ default: m.AnalyticsPage })),
);
const ResourcesPage = lazy(() =>
  import("./features/resources/ResourcesPage").then((m) => ({ default: m.ResourcesPage })),
);
const QuestionAuthoringPage = lazy(() =>
  import("./features/faculty/QuestionAuthoringPage").then((m) => ({
    default: m.QuestionAuthoringPage,
  })),
);
const BatchesPage = lazy(() =>
  import("./features/faculty/BatchesPage").then((m) => ({
    default: m.BatchesPage,
  })),
);
const CommunityPage = lazy(() =>
  import("./features/communication/CommunityPage").then((m) => ({
    default: m.CommunityPage,
  })),
);
const CalendarPage = lazy(() =>
  import("./features/communication/CalendarPage").then((m) => ({
    default: m.CalendarPage,
  })),
);
const AnnouncementsPage = lazy(() =>
  import("./features/communication/AnnouncementsPage").then((m) => ({
    default: m.AnnouncementsPage,
  })),
);
const ConsultancyPage = lazy(() =>
  import("./features/consultancy/ConsultancyPage").then((m) => ({
    default: m.ConsultancyPage,
  })),
);
const GrowthHubPage = lazy(() =>
  import("./features/growth/GrowthHubPage").then((m) => ({
    default: m.GrowthHubPage,
  })),
);
const StudyAssistantPage = lazy(() =>
  import("./features/assistant/StudyAssistantPage").then((m) => ({
    default: m.StudyAssistantPage,
  })),
);
const CouponsPage = lazy(() =>
  import("./features/growth/CouponsPage").then((m) => ({
    default: m.CouponsPage,
  })),
);
const AdminControlPage = lazy(() =>
  import("./features/admin/AdminControlPage").then((m) => ({
    default: m.AdminControlPage,
  })),
);

const PageLoader: React.FC = () => (
  <div className="min-h-[50vh] flex items-center justify-center">
    <div className="h-8 w-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin" />
  </div>
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const PasswordRecoveryModal: React.FC = () => {
  const { isPasswordRecovery, completePasswordRecovery, clearPasswordRecovery } = useAuth();
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!isPasswordRecovery) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await completePasswordRecovery(newPassword);
      setNewPassword("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not update password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 p-6 shadow-xl space-y-3"
      >
        <h2 className="text-base font-bold text-slate-900">Set New Password</h2>
        <p className="text-xs text-slate-500">
          Enter a new password to finish recovering your account.
        </p>
        {error && (
          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
            {error}
          </div>
        )}
        <input
          type="password"
          required
          minLength={6}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New password (min 6 characters)"
          className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-hidden focus:ring-2 focus:ring-[#6D5DF6]"
        />
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={clearPasswordRecovery}
            className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#6D5DF6] to-[#8B5CF6] text-xs font-semibold text-white disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Saving..." : "Save Password"}
          </button>
        </div>
      </form>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <PasswordRecoveryModal />
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Public routes */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Track onboarding (Requires Auth, but allows 0 active tracks) */}
              <Route
                path="/onboarding/exam-select"
                element={
                  <AuthGuard>
                    <ExamSelectPage />
                  </AuthGuard>
                }
              />

              {/* Learner routes (Requires Auth + Active Exam Track) */}
              <Route
                element={
                  <AuthGuard>
                    <ExamAccessGuard>
                      <LearnerLayout />
                    </ExamAccessGuard>
                  </AuthGuard>
                }
              >
                <Route path="/dashboard" element={<StudentDashboard />} />
                <Route path="/curriculum" element={<CurriculumPage />} />
                <Route path="/assessments" element={<AssessmentsPage />} />
                <Route path="/resources" element={<ResourcesPage />} />
                <Route
                  path="/analytics"
                  element={
                    <RoleGuard allowedRoles={["STUDENT"]}>
                      <AnalyticsPage />
                    </RoleGuard>
                  }
                />
                <Route path="/batches" element={<BatchesPage />} />
                <Route path="/calendar" element={<CalendarPage />} />
                <Route path="/announcements" element={<AnnouncementsPage />} />
                <Route path="/community" element={<CommunityPage />} />
                <Route
                  path="/consultancy"
                  element={
                    <RoleGuard
                      allowedRoles={[
                        "STUDENT",
                        "CONSULTANT_AGENT",
                        "INSTITUTE_ADMIN",
                        "PLATFORM_ADMIN",
                      ]}
                    >
                      <ConsultancyPage />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/tutor"
                  element={
                    <RoleGuard allowedRoles={["STUDENT"]}>
                      <StudyAssistantPage />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/growth"
                  element={
                    <RoleGuard
                      allowedRoles={[
                        "STUDENT",
                        "CONSULTANT_AGENT",
                        "INSTITUTE_ADMIN",
                        "PLATFORM_ADMIN",
                      ]}
                    >
                      <GrowthHubPage />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/coupons"
                  element={
                    <RoleGuard allowedRoles={["INSTITUTE_ADMIN", "PLATFORM_ADMIN"]}>
                      <CouponsPage />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/admin"
                  element={
                    <RoleGuard allowedRoles={["INSTITUTE_ADMIN", "PLATFORM_ADMIN"]}>
                      <AdminControlPage />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/faculty/questions"
                  element={
                    <RoleGuard allowedRoles={["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"]}>
                      <QuestionAuthoringPage />
                    </RoleGuard>
                  }
                />
                <Route path="/faculty/batches" element={<BatchesPage />} />
              </Route>

              {/* Wildcard redirect */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
};

export default App;
