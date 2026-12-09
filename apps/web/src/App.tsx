import React, { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider } from "./shared/context/AuthContext";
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

export const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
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
                <Route path="/analytics" element={<AnalyticsPage />} />
                <Route
                  path="/faculty/questions"
                  element={
                    <RoleGuard allowedRoles={["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"]}>
                      <QuestionAuthoringPage />
                    </RoleGuard>
                  }
                />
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
