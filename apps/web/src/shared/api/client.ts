import type {
  CurrentUserDto,
  AuthLoginResponseDto,
  LoginCredentialsInput,
  PortalSignupInput,
  DeleteOwnAccountInput,
  ForgotPasswordRequestInput,
  ResetPasswordWithCodeInput,
  ResetPortalPasswordInput,
  ExamAccessDto,
  SelectExamTrackInput,
  SwitchExamYearInput,
  UpdateProfileInput,
  ApiResponse,
  ExamTrackCode,
  TopicProgressDto,
  ProgressStatus,
  UpdateTopicProgressInput,
  StudentLearningSummaryDto,
  ResourceMetadataDto,
  ResourceType,
  SignedUrlResponseDto,
  CreateResourceInput,
  AssessmentSummaryDto,
  AssessmentAttemptDto,
  AssessmentResultDto,
  AutosaveAnswerBodyInput,
  CreateAssessmentInput,
  QuestionAuthoringInput,
  BulkQuestionAuthoringInput,
  BulkQuestionAuthoringResultDto,
  BulkQuestionVersionReviewInput,
  BulkAIReviewDecisionInput,
  CreateQuestionVersionInput,
  QuestionContainerDto,
  QuestionVersionDto,
  QuestionVersionReviewInput,
  AIDraftGenerateInput,
  AIDraftReviewItemDto,
  ReviewDecisionInput,
  StudentAnalyticsReportDto,
  CohortAnalyticsSummaryDto,
  BatchDto,
  BatchEnrollmentDto,
  CreateBatchInput,
  AnnouncementDto,
  CreateAnnouncementInput,
  CalendarEventDto,
  CreateCalendarEventInput,
  CommunicationTrackScope,
  CommunityPostDto,
  CommunityPostStatus,
  CommunityReplyDto,
  CreateCommunityPostInput,
  CreateCommunityReplyInput,
  PollDto,
  CreatePollInput,
  SubscriptionPlanDto,
  CreatePlanInput,
  PlanAudience,
  CreateCheckoutInput,
  SubscriptionDto,
  PaymentTransactionDto,
  CouponDto,
  CreateCouponInput,
  ValidateDiscountInput,
  DiscountPreviewDto,
  AdminUserDto,
  AdminCreateUserInput,
  AdminCreatePaymentInput,
  InstituteDto,
  OnboardInstituteInput,
  StudyAssistantAskInput,
  StudyAssistantResponseDto,
} from "@MedPrep/api-contracts";
import { FALLBACK_RESOURCES } from "../../features/resources/resourcesData";
import {
  FALLBACK_ASSESSMENTS,
  scoreFallbackAttempt,
  type FallbackAssessment,
} from "../../features/assessments/assessmentsData";
import {
  SEED_QUESTIONS_FALLBACK,
  generateFallbackAIDrafts,
} from "../../features/faculty/facultyFallbackData";
import { buildFallbackAnalyticsReport } from "../../features/analytics/analyticsFallback";
import { resolveFrontendSyllabusQa } from "../../features/assistant/syllabusQaResolver";
import {
  buildFallbackStudentSummaries,
  lookupSyllabusTopic,
  type StoredStudentProgressRecord,
} from "../../features/curriculum/syllabusLookup";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

export type TrackSelectionChoice = ExamTrackCode | "BOTH";
export type ClientUserRole =
  "STUDENT" | "FACULTY" | "CONSULTANT_AGENT" | "INSTITUTE_ADMIN" | "PLATFORM_ADMIN";

class ApiClient {
  private token: string | null = null;
  private role: ClientUserRole = "STUDENT";
  private inMemoryFileBlobs = new Map<string, string>();

  constructor() {
    this.token = localStorage.getItem("medprep_auth_token");
    this.role = (localStorage.getItem("medprep_user_role") as ClientUserRole) || "STUDENT";
  }

  public setToken(token: string | null): void {
    this.token = token;
    if (token) {
      localStorage.setItem("medprep_auth_token", token);
    } else {
      localStorage.removeItem("medprep_auth_token");
    }
  }

  public setRole(role: ClientUserRole): void {
    this.role = role;
    localStorage.setItem("medprep_user_role", role);
  }

  public getRole(): ClientUserRole {
    return this.role;
  }

  public getToken(): string | null {
    return this.token;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string>),
    };

    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`;
      const isJwtToken = this.token.split(".").length === 3;
      if (!isJwtToken) {
        headers["x-user-id"] = this.token;
        headers["x-user-role"] = this.role;
        if (this.role === "FACULTY" || this.role === "INSTITUTE_ADMIN") {
          headers["x-institution-id"] = "inst-apex-medical";
        }
      }
    }

    const url = `${API_BASE_URL}${endpoint}`;
    try {
      const res = await fetch(url, { ...options, headers });
      if (res.status === 404 && endpoint.startsWith("/identity/auth/")) {
        console.warn(`[ApiClient] Backend returned 404 for ${url}. Using local fallback.`);
        return this.handleFallback<T>(endpoint, options);
      }
      const data: ApiResponse<T> = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || `Request failed with status ${res.status}`);
      }

      return data.data as T;
    } catch (err: unknown) {
      if (err instanceof TypeError || err instanceof SyntaxError) {
        console.warn(`[ApiClient] Failed to connect to ${url}. Using local fallback.`);
        return this.handleFallback<T>(endpoint, options);
      }
      throw err;
    }
  }

  private getStoredUser(): CurrentUserDto {
    const activeRaw = localStorage.getItem("medprep_active_session_user");
    if (activeRaw) {
      try {
        const parsed = JSON.parse(activeRaw) as CurrentUserDto;
        if (parsed && (!this.token || parsed.id === this.token)) {
          return parsed;
        }
      } catch {
        // ignore malformed cache
      }
    }

    if (this.token) {
      try {
        const users: AdminUserDto[] = JSON.parse(localStorage.getItem("medprep_admin_users") || "[]");
        const matched = users.find((u) => u.id === this.token && u.status !== "SUSPENDED");
        if (matched) {
          return {
            id: matched.id,
            email: matched.email,
            fullName: matched.fullName,
            phone: null,
            avatarPath: null,
            preferredInterfaceLanguage: "en",
            role: matched.role,
            referralCode: matched.referralCode ?? null,
            status: matched.status,
            activeTracks: matched.examTracks,
            examAccesses: matched.examTracks.map((trk) => ({
              id: `acc-${matched.id}-${trk.toLowerCase()}`,
              profileId: matched.id,
              examTrackId: trk === "NEET_UG" ? "trk-neet-ug-001" : "trk-imat-002",
              examTrackCode: trk,
              examVersionId: trk === "NEET_UG" ? "ver-neet-2026" : "ver-imat-2026",
              examYear: 2026,
              accessSource: matched.role === "STUDENT" ? "PERSONAL" : "INSTITUTION",
              institutionId: matched.institutionId,
              status: "ACTIVE",
              validFrom: new Date().toISOString(),
              validUntil: null,
            })),
            memberships: [],
          };
        }
      } catch {
        // ignore storage parse error
      }
    }

    const isFaculty = this.token === "usr-demo-faculty" || this.role === "FACULTY";
    const isConsultant = this.token === "usr-demo-consultant" || this.role === "CONSULTANT_AGENT";
    const isAdmin =
      this.token === "usr-demo-admin" ||
      this.role === "INSTITUTE_ADMIN" ||
      this.role === "PLATFORM_ADMIN";

    if (isConsultant) {
      return {
        id: "usr-demo-consultant",
        email: "consultant@medprep.app",
        fullName: "Priya Nair (Consultant Agent)",
        phone: "+91 9876543210",
        avatarPath: null,
        preferredInterfaceLanguage: "en",
        role: "CONSULTANT_AGENT",
        referralCode: "APEX2026",
        status: "ACTIVE",
        activeTracks: ["NEET_UG", "IMAT"],
        examAccesses: [
          {
            id: "acc-cons-neet",
            profileId: "usr-demo-consultant",
            examTrackId: "trk-neet-ug-001",
            examTrackCode: "NEET_UG",
            examVersionId: "ver-neet-2026",
            examYear: 2026,
            accessSource: "INSTITUTION",
            institutionId: "inst-apex-medical",
            status: "ACTIVE",
            validFrom: new Date().toISOString(),
            validUntil: null,
          },
          {
            id: "acc-cons-imat",
            profileId: "usr-demo-consultant",
            examTrackId: "trk-imat-002",
            examTrackCode: "IMAT",
            examVersionId: "ver-imat-2026",
            examYear: 2026,
            accessSource: "INSTITUTION",
            institutionId: "inst-apex-medical",
            status: "ACTIVE",
            validFrom: new Date().toISOString(),
            validUntil: null,
          },
        ],
        memberships: [],
      };
    }

    if (isFaculty || isAdmin) {
      const key = isAdmin ? "medprep_demo_user_ADMIN" : "medprep_demo_user_FACULTY";
      const stored = localStorage.getItem(key);
      if (stored) return JSON.parse(stored);

      return {
        id: isAdmin ? "usr-demo-admin" : "usr-demo-faculty",
        email: isAdmin ? "admin@medprep.app" : "faculty@apex.medprep.app",
        fullName: isAdmin ? "Platform & Academic Admin" : "Dr. Ananya Sharma (Faculty)",
        phone: "+91 9876543210",
        avatarPath: null,
        preferredInterfaceLanguage: "en",
        role: isAdmin ? "PLATFORM_ADMIN" : "FACULTY",
        status: "ACTIVE",
        activeTracks: ["NEET_UG", "IMAT"],
        examAccesses: [
          {
            id: "acc-priv-neet",
            profileId: isAdmin ? "usr-demo-admin" : "usr-demo-faculty",
            examTrackId: "trk-neet-ug-001",
            examTrackCode: "NEET_UG",
            examVersionId: "ver-neet-2026",
            examYear: 2026,
            accessSource: "INSTITUTION",
            institutionId: "inst-apex-medical",
            status: "ACTIVE",
            validFrom: new Date().toISOString(),
            validUntil: null,
          },
          {
            id: "acc-priv-imat",
            profileId: isAdmin ? "usr-demo-admin" : "usr-demo-faculty",
            examTrackId: "trk-imat-002",
            examTrackCode: "IMAT",
            examVersionId: "ver-imat-2026",
            examYear: 2026,
            accessSource: "INSTITUTION",
            institutionId: "inst-apex-medical",
            status: "ACTIVE",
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
            role: isAdmin ? "INSTITUTE_ADMIN" : "FACULTY",
            status: "ACTIVE",
            joinedAt: new Date().toISOString(),
          },
        ],
      };
    }

    const isImat =
      this.token === "usr-demo-imat" || localStorage.getItem("medprep_active_track") === "IMAT";

    const defaultTrack: ExamTrackCode = isImat ? "IMAT" : "NEET_UG";
    const userStorageKey = isImat ? "medprep_demo_user_IMAT" : "medprep_demo_user_NEET";
    const storedUserJson = localStorage.getItem(userStorageKey);

    return storedUserJson
      ? JSON.parse(storedUserJson)
      : {
        id: isImat ? "usr-demo-imat" : "usr-demo-neet",
        email: isImat ? "imat.aspirant@medprep.app" : "neet.aspirant@medprep.app",
        fullName: isImat ? "IMAT Aspirant (Marco)" : "NEET Aspirant (Rahul)",
        phone: "+91 9876543210",
        avatarPath: null,
        preferredInterfaceLanguage: "en",
        role: "STUDENT",
        status: "ACTIVE",
        activeTracks: [defaultTrack],
        examAccesses: [
          {
            id: `acc-demo-${defaultTrack.toLowerCase()}`,
            profileId: isImat ? "usr-demo-imat" : "usr-demo-neet",
            examTrackId: isImat ? "trk-imat-002" : "trk-neet-ug-001",
            examTrackCode: defaultTrack,
            examVersionId: isImat ? "ver-imat-2026" : "ver-neet-2026",
            examYear: 2026,
            accessSource: "PERSONAL",
            institutionId: null,
            status: "ACTIVE",
            validFrom: new Date().toISOString(),
            validUntil: null,
          },
        ],
        memberships: [],
      };
  }

  private async handleFallback<T>(endpoint: string, options: RequestInit): Promise<T> {
    let storedUser = this.getStoredUser();
    const userStorageKey =
      storedUser.role === "PLATFORM_ADMIN" || storedUser.role === "INSTITUTE_ADMIN"
        ? "medprep_demo_user_ADMIN"
        : storedUser.role === "FACULTY"
          ? "medprep_demo_user_FACULTY"
          : storedUser.activeTracks.includes("IMAT")
            ? "medprep_demo_user_IMAT"
            : "medprep_demo_user_NEET";

    // Auth Login & Strict Admin-Only Registration Fallbacks
    const passMapKey = "medprep_fallback_passwords_v1";
    const usersListKey = "medprep_admin_users";
    const deletedUsersKey = "medprep_deleted_admin_user_emails_v1";
    const resetRequestsKey = "medprep_reset_requests_v1";
    const resetCodesKey = "medprep_reset_codes_v1";
    const getResetRequests = (): Set<string> => {
      try {
        const list: string[] = JSON.parse(localStorage.getItem(resetRequestsKey) || "[]");
        return new Set(list.map((e) => e.toLowerCase()));
      } catch {
        return new Set();
      }
    };
    const saveResetRequests = (set: Set<string>): void => {
      localStorage.setItem(resetRequestsKey, JSON.stringify(Array.from(set)));
    };
    const getResetCodes = (): Record<string, { code: string; attempts: number }> => {
      try {
        return JSON.parse(localStorage.getItem(resetCodesKey) || "{}") as Record<
          string,
          { code: string; attempts: number }
        >;
      } catch {
        return {};
      }
    };
    const saveResetCodes = (map: Record<string, { code: string; attempts: number }>): void => {
      localStorage.setItem(resetCodesKey, JSON.stringify(map));
    };
    const generateLocalResetCode = (): string => {
      const bytes = new Uint8Array(4);
      crypto.getRandomValues(bytes);
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
        .join("")
        .toUpperCase();
      return `${hex.slice(0, 4)}-${hex.slice(4, 8)}`;
    };
    const withSafeResetFlags = (u: AdminUserDto): AdminUserDto => {
      const key = u.email.toLowerCase();
      const reqs = getResetRequests();
      const codes = getResetCodes();
      return {
        ...u,
        passwordResetRequested: reqs.has(key),
        hasActiveResetCode: Boolean(codes[key]),
      };
    };
    const getDeletedEmails = (): Set<string> => {
      try {
        const list: string[] = JSON.parse(localStorage.getItem(deletedUsersKey) || "[]");
        return new Set(list.map((e) => e.toLowerCase()));
      } catch {
        return new Set();
      }
    };
    const markEmailDeleted = (email: string): void => {
      const deleted = getDeletedEmails();
      deleted.add(email.trim().toLowerCase());
      localStorage.setItem(deletedUsersKey, JSON.stringify(Array.from(deleted)));
    };
    const unmarkEmailDeleted = (email: string): void => {
      const deleted = getDeletedEmails();
      deleted.delete(email.trim().toLowerCase());
      localStorage.setItem(deletedUsersKey, JSON.stringify(Array.from(deleted)));
    };
    const seedFallbackUsers: AdminUserDto[] = [
      {
        id: "usr-demo-admin",
        fullName: "Platform & Academic Admin",
        email: "admin@medprep.app",
        role: "PLATFORM_ADMIN",
        examTracks: ["NEET_UG", "IMAT"],
        institutionId: "inst-apex-medical",
        status: "ACTIVE",
        createdAt: new Date().toISOString(),
      },
      {
        id: "usr-demo-faculty",
        fullName: "Dr. Ananya Sharma (Faculty)",
        email: "faculty@apex.medprep.app",
        role: "FACULTY",
        examTracks: ["NEET_UG", "IMAT"],
        institutionId: "inst-apex-medical",
        status: "ACTIVE",
        createdAt: new Date().toISOString(),
      },
      {
        id: "usr-demo-consultant",
        fullName: "Priya Nair (Consultant Agent)",
        email: "consultant@medprep.app",
        role: "CONSULTANT_AGENT",
        examTracks: ["NEET_UG", "IMAT"],
        institutionId: "inst-apex-medical",
        referralCode: "APEX2026",
        status: "ACTIVE",
        createdAt: new Date().toISOString(),
      },
      {
        id: "usr-demo-neet",
        fullName: "Rahul Verma",
        email: "neet.aspirant@medprep.app",
        role: "STUDENT",
        examTracks: ["NEET_UG"],
        institutionId: null,
        status: "ACTIVE",
        createdAt: new Date().toISOString(),
      },
      {
        id: "usr-demo-imat",
        fullName: "Marco Rossi",
        email: "imat.aspirant@medprep.app",
        role: "STUDENT",
        examTracks: ["IMAT"],
        institutionId: null,
        status: "ACTIVE",
        createdAt: new Date().toISOString(),
      },
    ];
    const deletedSeedEmails = getDeletedEmails();
    const defaultSeedPasswords: Record<string, string> = {
      "admin@medprep.app": "MedPrep@2026",
      "faculty@apex.medprep.app": "MedPrep@2026",
      "consultant@medprep.app": "MedPrep@2026",
      "neet.aspirant@medprep.app": "MedPrep@2026",
      "imat.aspirant@medprep.app": "MedPrep@2026",
    };
    const passMap: Record<string, string> = {
      ...Object.fromEntries(
        Object.entries(defaultSeedPasswords).filter(([k]) => !deletedSeedEmails.has(k)),
      ),
      ...JSON.parse(localStorage.getItem(passMapKey) || "{}"),
    };
    localStorage.setItem(passMapKey, JSON.stringify(passMap));

    const getMergedDirectory = (): AdminUserDto[] => {
      const existing: AdminUserDto[] = JSON.parse(localStorage.getItem(usersListKey) || "[]");
      const existingEmails = new Set(existing.map((u) => u.email.toLowerCase()));
      const deletedEmails = getDeletedEmails();
      const merged = [
        ...existing,
        ...seedFallbackUsers.filter(
          (s) =>
            !existingEmails.has(s.email.toLowerCase()) &&
            !deletedEmails.has(s.email.toLowerCase()),
        ),
      ];
      localStorage.setItem(usersListKey, JSON.stringify(merged));
      return merged.map(withSafeResetFlags);
    };

    if (endpoint === "/identity/auth/setup-status" && (!options.method || options.method === "GET")) {
      // One-time fresh-start cleanup: remove all existing profiles and reopen 1-time Admin setup
      if (!localStorage.getItem("medprep_fresh_start_reset_v2")) {
        localStorage.setItem(usersListKey, "[]");
        localStorage.setItem(passMapKey, "{}");
        localStorage.setItem(resetRequestsKey, "[]");
        localStorage.setItem(resetCodesKey, "{}");
        localStorage.setItem(
          deletedUsersKey,
          JSON.stringify(seedFallbackUsers.map((s) => s.email.toLowerCase())),
        );
        localStorage.removeItem("medprep_active_session_user");
        localStorage.removeItem("medprep_initial_admin_registered");
        localStorage.setItem("medprep_fresh_start_reset_v2", "true");
      }
      const completed = localStorage.getItem("medprep_initial_admin_registered") === "true";
      return { adminSetupAvailable: !completed } as T;
    }

    if (endpoint === "/identity/auth/signup" && options.method === "POST") {
      const body = JSON.parse(options.body as string) as PortalSignupInput;
      if (body.role === "PLATFORM_ADMIN") {
        const completed = localStorage.getItem("medprep_initial_admin_registered") === "true";
        if (completed) {
          throw new Error(
            "Initial Administrator setup has already been completed and is now disabled.",
          );
        }
      }
      const dir = getMergedDirectory();
      const emailLower = body.email.trim().toLowerCase();
      if (dir.some((u) => u.email.toLowerCase() === emailLower)) {
        throw new Error(`An account with email '${emailLower}' already exists.`);
      }
      const id = `usr-${Date.now()}`;
      unmarkEmailDeleted(emailLower);
      const examTracks: ExamTrackCode[] =
        body.examTrack === "BOTH" ? ["NEET_UG", "IMAT"] : [body.examTrack || "NEET_UG"];
      const initialStatus: AdminUserDto["status"] =
        body.role === "PLATFORM_ADMIN" ? "ACTIVE" : "PENDING";
      const created: AdminUserDto = {
        id,
        fullName: body.fullName.trim(),
        email: emailLower,
        role: body.role,
        examTracks,
        institutionId: body.role === "STUDENT" ? null : "inst-apex-medical",
        referralCode:
          body.role === "CONSULTANT_AGENT"
            ? body.referralCode?.trim().toUpperCase() || `REF_${String(Date.now()).slice(-4)}`
            : body.referralCode?.trim().toUpperCase() || null,
        status: initialStatus,
        createdAt: new Date().toISOString(),
      };
      dir.unshift(created);
      unmarkEmailDeleted(emailLower);
      localStorage.setItem(usersListKey, JSON.stringify(dir));
      passMap[emailLower] = body.password;
      localStorage.setItem(passMapKey, JSON.stringify(passMap));
      if (body.role === "PLATFORM_ADMIN") {
        localStorage.setItem("medprep_initial_admin_registered", "true");
      }

      const userDto: CurrentUserDto = {
        id: created.id,
        email: created.email,
        fullName: created.fullName,
        phone: body.phone?.trim() || null,
        avatarPath: null,
        preferredInterfaceLanguage: "en",
        role: created.role,
        referralCode: created.referralCode ?? null,
        status: created.status,
        activeTracks: created.examTracks,
        examAccesses: created.examTracks.map((trk) => ({
          id: `acc-${created.id}-${trk.toLowerCase()}`,
          profileId: created.id,
          examTrackId: trk === "NEET_UG" ? "trk-neet-ug-001" : "trk-imat-002",
          examTrackCode: trk,
          examVersionId: trk === "NEET_UG" ? "ver-neet-2026" : "ver-imat-2026",
          examYear: 2026,
          accessSource: created.role === "STUDENT" ? "PERSONAL" : "INSTITUTION",
          institutionId: created.institutionId,
          status: "ACTIVE",
          validFrom: new Date().toISOString(),
          validUntil: null,
        })),
        memberships: [],
      };
      localStorage.setItem("medprep_active_session_user", JSON.stringify(userDto));
      return { token: created.id, user: userDto } as T;
    }

    if (endpoint === "/identity/auth/delete-account" && options.method === "POST") {
      const body = JSON.parse(options.body as string) as DeleteOwnAccountInput;
      const dir = getMergedDirectory();
      const emailLower = body.email.trim().toLowerCase();
      const found = dir.find((u) => u.email.toLowerCase() === emailLower && u.status !== "SUSPENDED");
      const expectedPass = passMap[emailLower];
      if (!found || !expectedPass || expectedPass !== body.password) {
        throw new Error("Invalid email or password. Account deletion cancelled.");
      }
      markEmailDeleted(emailLower);
      localStorage.setItem(usersListKey, JSON.stringify(dir.filter((u) => u.id !== found.id)));
      delete passMap[emailLower];
      localStorage.setItem(passMapKey, JSON.stringify(passMap));
      if (found.role === "PLATFORM_ADMIN") {
        localStorage.removeItem("medprep_initial_admin_registered");
      }
      return { deleted: true } as T;
    }

    if (endpoint === "/identity/auth/forgot-password" && options.method === "POST") {
      const body = JSON.parse(options.body as string) as ForgotPasswordRequestInput;
      const dir = getMergedDirectory();
      const emailLower = body.email.trim().toLowerCase();
      const found = dir.find((u) => u.email.toLowerCase() === emailLower && u.status !== "SUSPENDED");
      if (!found) {
        throw new Error("No active account found for that email address.");
      }
      const resetCode = generateLocalResetCode();
      const reqs = getResetRequests();
      reqs.add(emailLower);
      saveResetRequests(reqs);
      const codes = getResetCodes();
      codes[emailLower] = { code: resetCode, attempts: 0 };
      saveResetCodes(codes);
      return { requested: true, resetCode, user: withSafeResetFlags(found) } as T;
    }

    if (endpoint === "/identity/auth/reset-password" && options.method === "POST") {
      const body = JSON.parse(options.body as string) as Partial<ResetPasswordWithCodeInput> &
        ResetPortalPasswordInput;
      const dir = getMergedDirectory();
      const emailLower = body.email.trim().toLowerCase();
      const found = dir.find((u) => u.email.toLowerCase() === emailLower && u.status !== "SUSPENDED");
      if (!found) {
        throw new Error("No active account found for that email address.");
      }
      if (typeof body.code === "string") {
        const codes = getResetCodes();
        const entry = codes[emailLower];
        if (!entry) {
          throw new Error("No active reset code found. Please request a new reset code.");
        }
        if (body.code.trim().toUpperCase() !== entry.code.toUpperCase()) {
          entry.attempts += 1;
          if (entry.attempts >= 5) {
            delete codes[emailLower];
            saveResetCodes(codes);
            throw new Error(
              "Reset code invalidated after 5 failed attempts. Please request a new code.",
            );
          }
          saveResetCodes(codes);
          throw new Error(`Invalid reset code. ${5 - entry.attempts} attempt(s) remaining.`);
        }
        delete codes[emailLower];
        saveResetCodes(codes);
      }
      const reqs = getResetRequests();
      reqs.delete(emailLower);
      saveResetRequests(reqs);
      passMap[emailLower] = body.newPassword;
      localStorage.setItem(passMapKey, JSON.stringify(passMap));
      return { updated: true, user: withSafeResetFlags(found) } as T;
    }

    if (endpoint === "/identity/auth/login" && options.method === "POST") {
      const body = JSON.parse(options.body as string) as LoginCredentialsInput;
      const dir = getMergedDirectory();
      const emailLower = body.email.trim().toLowerCase();
      const found = dir.find((u) => u.email.toLowerCase() === emailLower && u.status !== "SUSPENDED");
      const expectedPass = passMap[emailLower];
      if (!found || !expectedPass || expectedPass !== body.password) {
        throw new Error("Invalid email or password.");
      }
      const userDto: CurrentUserDto = {
        id: found.id,
        email: found.email,
        fullName: found.fullName,
        phone: null,
        avatarPath: null,
        preferredInterfaceLanguage: "en",
        role: found.role,
        referralCode: found.referralCode ?? null,
        status: found.status,
        activeTracks: found.examTracks,
        examAccesses: found.examTracks.map((trk) => ({
          id: `acc-${found.id}-${trk.toLowerCase()}`,
          profileId: found.id,
          examTrackId: trk === "NEET_UG" ? "trk-neet-ug-001" : "trk-imat-002",
          examTrackCode: trk,
          examVersionId: trk === "NEET_UG" ? "ver-neet-2026" : "ver-imat-2026",
          examYear: 2026,
          accessSource: found.role === "STUDENT" ? "PERSONAL" : "INSTITUTION",
          institutionId: found.institutionId,
          status: "ACTIVE",
          validFrom: new Date().toISOString(),
          validUntil: null,
        })),
        memberships: [],
      };
      localStorage.setItem("medprep_active_session_user", JSON.stringify(userDto));
      return { token: found.id, user: userDto } as T;
    }

    if (endpoint === "/identity/auth/register" && options.method === "POST") {
      if (this.role !== "PLATFORM_ADMIN" && this.role !== "INSTITUTE_ADMIN") {
        throw new Error(
          "Only Administrators are permitted to register Students, Faculty, or Consultant Agents.",
        );
      }
      const body = JSON.parse(options.body as string) as AdminCreateUserInput;
      const dir = getMergedDirectory();
      const emailLower = body.email.trim().toLowerCase();
      if (dir.some((u) => u.email.toLowerCase() === emailLower)) {
        throw new Error(`An account with email '${emailLower}' already exists.`);
      }
      const id = `usr-${Date.now()}`;
      unmarkEmailDeleted(emailLower);
      const created: AdminUserDto = {
        id,
        fullName: body.fullName.trim(),
        email: emailLower,
        role: body.role,
        examTracks: body.examTrack === "BOTH" ? ["NEET_UG", "IMAT"] : [body.examTrack],
        institutionId: body.institutionId ?? (body.role === "STUDENT" ? null : "inst-apex-medical"),
        referralCode:
          body.role === "CONSULTANT_AGENT"
            ? body.referralCode?.trim().toUpperCase() || `REF_${String(Date.now()).slice(-4)}`
            : body.referralCode?.trim().toUpperCase() || null,
        status: "ACTIVE",
        createdAt: new Date().toISOString(),
      };
      dir.unshift(created);
      unmarkEmailDeleted(emailLower);
      localStorage.setItem(usersListKey, JSON.stringify(dir));
      passMap[emailLower] = body.password || "MedPrep@2026";
      localStorage.setItem(passMapKey, JSON.stringify(passMap));
      return created as T;
    }

    // Identity fallbacks
    if (endpoint === "/identity/me" && (!options.method || options.method === "GET")) {
      return storedUser as T;
    }

    if (endpoint === "/identity/me/exam-access" && (!options.method || options.method === "GET")) {
      return storedUser.examAccesses as T;
    }

    if (endpoint === "/identity/me/exam-access" && options.method === "POST") {
      const body = JSON.parse(options.body as string) as SelectExamTrackInput;
      const track: ExamTrackCode = body.trackCode;

      if (!storedUser.activeTracks.includes(track)) {
        storedUser.activeTracks.push(track);
        const newAccess: ExamAccessDto = {
          id: `acc-demo-${track.toLowerCase()}`,
          profileId: storedUser.id,
          examTrackId: track === "NEET_UG" ? "trk-neet-ug-001" : "trk-imat-002",
          examTrackCode: track,
          examVersionId: track === "NEET_UG" ? "ver-neet-2026" : "ver-imat-2026",
          examYear: body.examYear || 2026,
          accessSource: "PERSONAL",
          institutionId: null,
          status: "ACTIVE",
          validFrom: new Date().toISOString(),
          validUntil: null,
        };
        storedUser.examAccesses.push(newAccess);
      }
      localStorage.setItem(userStorageKey, JSON.stringify(storedUser));
      const found = storedUser.examAccesses.find((a) => a.examTrackCode === track);
      return (found || storedUser.examAccesses[0]) as T;
    }

    if (endpoint === "/identity/me" && options.method === "PATCH") {
      const body = JSON.parse(options.body as string) as UpdateProfileInput;
      storedUser = { ...storedUser, ...body };
      localStorage.setItem(userStorageKey, JSON.stringify(storedUser));
      return storedUser as T;
    }

    // Learning progress fallbacks
    const progressKey = `medprep_topic_progress_${storedUser.id}`;
    const storedProgress: Record<string, TopicProgressDto> = JSON.parse(
      localStorage.getItem(progressKey) || "{}",
    );

    const allProgressKey = "medprep_all_student_progress_v1";
    const demoEmails = new Set([
      "neet.aspirant@medprep.app",
      "imat.aspirant@medprep.app",
      "faculty@apex.medprep.app",
      "consultant@medprep.app",
      "admin@medprep.app",
    ]);
    const demoIds = new Set(["usr-demo-student", "usr-demo-neet", "usr-demo-imat"]);
    const rawAllProgress: StoredStudentProgressRecord[] = JSON.parse(
      localStorage.getItem(allProgressKey) || "[]",
    );
    const adminUsersList: AdminUserDto[] = JSON.parse(
      localStorage.getItem("medprep_admin_users_v1") || "[]",
    );
    const nonStudentEmails = new Set<string>(
      adminUsersList
        .filter((u) => u.role !== "STUDENT")
        .map((u) => (u.email || "").toLowerCase()),
    );
    const nonStudentIds = new Set<string>(
      adminUsersList.filter((u) => u.role !== "STUDENT").map((u) => u.id),
    );
    // Explicitly exclude default admin alias even if not yet listed
    nonStudentEmails.add("alice@admin.in");

    const allStudentProgress: StoredStudentProgressRecord[] = rawAllProgress.filter(
      (r) =>
        !demoIds.has(r.profileId) &&
        !demoEmails.has((r.email || "").toLowerCase()) &&
        !nonStudentIds.has(r.profileId) &&
        !nonStudentEmails.has((r.email || "").toLowerCase()),
    );
    if (allStudentProgress.length !== rawAllProgress.length) {
      localStorage.setItem(allProgressKey, JSON.stringify(allStudentProgress));
    }

    if (
      endpoint.startsWith("/learning/progress/students") &&
      (!options.method || options.method === "GET")
    ) {
      if (this.role === "STUDENT") {
        throw new Error("Only faculty and administrators can inspect student learning progress.");
      }
      const [, qs] = endpoint.split("?");
      const track = new URLSearchParams(qs || "").get("examTrack") as ExamTrackCode | null;
      const completedOnly = allStudentProgress.filter((r) => r.status === "COMPLETED");
      return buildFallbackStudentSummaries(completedOnly, track || undefined) as T;
    }

    if (
      endpoint.startsWith("/learning/progress") &&
      (!options.method || options.method === "GET")
    ) {
      return Object.values(storedProgress) as T;
    }

    if (endpoint.startsWith("/learning/progress/") && options.method === "PUT") {
      const nodeId = decodeURIComponent(endpoint.replace("/learning/progress/", ""));
      const body = JSON.parse(options.body as string) as UpdateTopicProgressInput;
      const now = new Date().toISOString();
      const updated: TopicProgressDto = {
        id: storedProgress[nodeId]?.id || `prog-${nodeId}`,
        profileId: storedUser.id,
        syllabusNodeId: nodeId,
        status: body.status,
        masteryScore: null,
        completedAt: body.status === "COMPLETED" ? now : null,
        updatedAt: now,
      };
      storedProgress[nodeId] = updated;
      localStorage.setItem(progressKey, JSON.stringify(storedProgress));

      if (storedUser.role === "STUDENT") {
        const meta = lookupSyllabusTopic(nodeId);
        const track =
          body.examTrack || meta?.examTrack || (nodeId.startsWith("imat") ? "IMAT" : "NEET_UG");
        const entry: StoredStudentProgressRecord = {
          profileId: storedUser.id,
          fullName: storedUser.fullName || storedUser.email || "Student",
          email: storedUser.email || `${storedUser.id}@medprep.app`,
          examTrack: track,
          subjectName: body.subjectName || meta?.subjectName || track,
          chapterId: body.chapterId || meta?.chapterId || nodeId,
          chapterTitle: body.chapterTitle || meta?.chapterTitle || "Syllabus Chapter",
          topicTitle: body.topicTitle || meta?.topicTitle || nodeId,
          syllabusNodeId: nodeId,
          status: body.status,
          completedAt: updated.completedAt,
          updatedAt: now,
        };
        const idx = allStudentProgress.findIndex(
          (x) => x.profileId === storedUser.id && x.syllabusNodeId === nodeId,
        );
        if (idx >= 0) allStudentProgress[idx] = entry;
        else allStudentProgress.unshift(entry);
        localStorage.setItem(allProgressKey, JSON.stringify(allStudentProgress));
      }

      return updated as T;
    }

    // Resources fallbacks
    if (endpoint.startsWith("/resources")) {
      const customKey = "medprep_uploaded_resources";
      const deletedResKey = "medprep_deleted_resource_ids";
      const uploadedResources: ResourceMetadataDto[] = JSON.parse(
        localStorage.getItem(customKey) || "[]",
      );
      const deletedResIds = new Set<string>(
        JSON.parse(localStorage.getItem(deletedResKey) || "[]"),
      );
      const allResources = [...uploadedResources, ...FALLBACK_RESOURCES].filter(
        (r) => !deletedResIds.has(r.id),
      );

      const [pathOnly, queryStr] = endpoint.split("?");

      if (pathOnly === "/resources" && (!options.method || options.method === "GET")) {
        const params = new URLSearchParams(queryStr || "");
        const trackFilter = params.get("examTrack") as ExamTrackCode | null;
        const typeFilter = params.get("resourceType") as ResourceType | null;
        const isPrivileged = this.role !== "STUDENT";

        const filtered = allResources.filter((r) => {
          if (!isPrivileged && r.status !== "PUBLISHED") return false;
          if (trackFilter && r.examTrackCode !== trackFilter) return false;
          if (typeFilter && r.resourceType !== typeFilter) return false;
          return true;
        });
        return filtered as T;
      }

      if (pathOnly === "/resources" && options.method === "POST") {
        if (this.role === "STUDENT") {
          throw new Error("Access denied. Students cannot upload documents.");
        }
        const body = JSON.parse(options.body as string) as CreateResourceInput;
        const now = new Date().toISOString();
        const id = `res-upload-${Date.now()}`;
        const examTrackCode: ExamTrackCode =
          body.examTrackCode || (body.examVersionId.includes("imat") ? "IMAT" : "NEET_UG");

        const created: ResourceMetadataDto = {
          id,
          contentScope: body.contentScope || "PLATFORM",
          institutionId: body.contentScope === "INSTITUTION" ? "inst-apex-medical" : null,
          examVersionId: body.examVersionId,
          examTrackCode,
          syllabusNodeId: body.syllabusNodeId ?? null,
          syllabusNodeTitle: body.syllabusNodeTitle ?? null,
          title: body.title,
          description: body.description ?? null,
          resourceType: body.resourceType,
          readingContent: body.readingContent ?? null,
          languageCode: body.languageCode || "en",
          status: body.publishImmediately ? "PUBLISHED" : "DRAFT",
          eligibleBatchIds: body.batchIds || [],
          file: body.fileName
            ? {
              id: `rf-${Date.now()}`,
              bucketId: "resources",
              storagePath: `${examTrackCode.toLowerCase()}/uploads/${body.fileName}`,
              fileName: body.fileName,
              mimeType: resolveFallbackMimeType(body.mimeType, body.fileName),
              fileSizeBytes: body.fileSizeBytes ?? 0,
            }
            : null,
          publishedAt: body.publishImmediately ? now : null,
          createdAt: now,
        };

        uploadedResources.unshift(created);
        localStorage.setItem(customKey, JSON.stringify(uploadedResources));

        if (body.fileContentBase64) {
          const resolvedMime = resolveFallbackMimeType(body.mimeType, body.fileName || "");
          const dataUrl = `data:${resolvedMime};base64,${body.fileContentBase64}`;
          this.inMemoryFileBlobs.set(id, dataUrl);
          await saveBlobToIndexedDb(id, dataUrl);
          if (dataUrl.length < 1_500_000) {
            try {
              const blobs = JSON.parse(localStorage.getItem("medprep_uploaded_file_blobs") || "{}");
              blobs[id] = dataUrl;
              localStorage.setItem("medprep_uploaded_file_blobs", JSON.stringify(blobs));
            } catch {
              // IndexedDB holds the primary copy
            }
          }
        }
        return created as T;
      }

      if (pathOnly.endsWith("/publish") && options.method === "POST") {
        if (this.role === "STUDENT") {
          throw new Error("Access denied. Students cannot publish resources.");
        }
        const resourceId = pathOnly.replace("/resources/", "").replace("/publish", "");
        const idx = uploadedResources.findIndex((r) => r.id === resourceId);
        if (idx >= 0) {
          uploadedResources[idx] = {
            ...uploadedResources[idx],
            status: "PUBLISHED",
            publishedAt: new Date().toISOString(),
          };
          localStorage.setItem(customKey, JSON.stringify(uploadedResources));
          return uploadedResources[idx] as T;
        }
        throw new Error(`Resource not found: ${resourceId}`);
      }

      if (options.method === "DELETE") {
        if (this.role === "STUDENT") {
          throw new Error("Access denied. Students cannot delete resources.");
        }
        const resourceId = pathOnly.replace("/resources/", "");
        const updatedCustom = uploadedResources.filter((r) => r.id !== resourceId);
        localStorage.setItem(customKey, JSON.stringify(updatedCustom));
        deletedResIds.add(resourceId);
        localStorage.setItem(deletedResKey, JSON.stringify(Array.from(deletedResIds)));
        return { deleted: true } as T;
      }

      const resourceId = pathOnly.replace("/resources/", "");
      const found = allResources.find((r) => r.id === resourceId);
      if (!found) {
        throw new Error(`Resource not found: ${resourceId}`);
      }

      let previewDataUrl: string | null =
        this.inMemoryFileBlobs.get(found.id) || (await readBlobFromIndexedDb(found.id));
      if (!previewDataUrl) {
        try {
          const blobs = JSON.parse(localStorage.getItem("medprep_uploaded_file_blobs") || "{}");
          previewDataUrl = blobs[found.id] || null;
        } catch {
          previewDataUrl = null;
        }
      }

      const enrichedResource: ResourceMetadataDto = found.file
        ? {
          ...found,
          file: {
            ...found.file,
            previewDataUrl,
          },
        }
        : found;

      const nowMs = Date.now();
      const expiresAt = new Date(nowMs + 60 * 1000).toISOString();
      const access: SignedUrlResponseDto = {
        resourceId: found.id,
        signedUrl: `https://storage.medprep.local/resources/${found.file?.storagePath || found.id}?expires=${Math.floor(nowMs / 1000) + 60}`,
        expiresAt,
        expiresInSeconds: 60,
        watermark: {
          viewerId: storedUser.id,
          viewerEmail: storedUser.email,
          issuedAt: new Date(nowMs).toISOString(),
        },
      };
      return { resource: enrichedResource, access } as T;
    }

    // Helper to merge newly added Question Bank seeds with stored user items
    const getStoredQuestionsMerged = (): QuestionContainerDto[] => {
      const qKey = "medprep_fallback_questions";
      const raw = localStorage.getItem(qKey);
      if (!raw) return [...SEED_QUESTIONS_FALLBACK];
      const existing: QuestionContainerDto[] = JSON.parse(raw);
      const existingIds = new Set(existing.map((q) => q.id));
      const missingSeeds = SEED_QUESTIONS_FALLBACK.filter((s) => !existingIds.has(s.id));
      if (missingSeeds.length > 0) {
        const merged = [...existing, ...missingSeeds];
        localStorage.setItem(qKey, JSON.stringify(merged));
        return merged;
      }
      return existing;
    };

    // Assessments & Question Bank sync fallbacks
    const getCombinedAssessments = (): FallbackAssessment[] => {
      const deletedAssmtIds = new Set<string>(
        JSON.parse(localStorage.getItem("medprep_deleted_assessment_ids") || "[]"),
      );
      const customAssessments: FallbackAssessment[] = JSON.parse(
        localStorage.getItem("medprep_custom_assessments") || "[]",
      );
      const qBankStored = getStoredQuestionsMerged();

      const qbankSets: FallbackAssessment[] = [];
      for (const trk of ["NEET_UG", "IMAT"] as const) {
        const pub = qBankStored
          .map((q) => q.currentVersion)
          .filter((v) => v.examTrack === trk && v.reviewStatus === "PUBLISHED");
        if (pub.length > 0) {
          const isImat = trk === "IMAT";
          qbankSets.push({
            id: isImat ? "assmt-qbank-imat" : "assmt-qbank-neet_ug",
            title: isImat
              ? "Faculty Question Bank — IMAT Live Practice Set"
              : "Faculty Question Bank — NEET-UG Live Practice Set",
            description: `Live cumulative test composed directly from ${pub.length} published ${isImat ? "IMAT" : "NEET-UG"} Question Bank item(s).`,
            examTrack: trk,
            examYear: 2026,
            assessmentType: "TOPIC_PRACTICE",
            questionCount: pub.length,
            durationMinutes: Math.max(10, pub.length * 2),
            maxMarks: Number((pub.length * (isImat ? 1.5 : 4)).toFixed(2)),
            optionCount: isImat ? 5 : 4,
            markingSummary: isImat
              ? "+1.5 Correct / -0.4 Incorrect / 0 Unanswered"
              : "+4 Correct / -1 Incorrect / 0 Unanswered",
            sections: Array.from(new Set(pub.map((v) => v.sectionCode))),
            questions: pub.map((v, idx) => ({
              id: v.questionId,
              questionVersionId: v.id,
              sectionCode: v.sectionCode,
              syllabusNodeId: v.syllabusNodeId ?? null,
              syllabusNodeTitle: v.syllabusNodeTitle ?? null,
              questionNumber: idx + 1,
              stem: v.questionText,
              options: v.options.map((o) => ({
                id: o.id,
                optionKey: o.optionKey,
                text: o.optionText,
              })),
              correctOptionIds: v.options.filter((o) => o.isCorrect).map((o) => o.id),
              explanation: v.explanation,
            })),
          });
        }
      }

      return [...customAssessments, ...qbankSets, ...FALLBACK_ASSESSMENTS].filter(
        (a) => !deletedAssmtIds.has(a.id),
      );
    };

    if (endpoint.startsWith("/assessments")) {
      const [pathOnly, queryStr] = endpoint.split("?");

      if (options.method === "DELETE") {
        if (this.role === "STUDENT") {
          throw new Error("Access denied: Students cannot delete assessments.");
        }
        const assmtId = pathOnly.replace("/assessments/", "");
        const customAssessments: FallbackAssessment[] = JSON.parse(
          localStorage.getItem("medprep_custom_assessments") || "[]",
        );
        localStorage.setItem(
          "medprep_custom_assessments",
          JSON.stringify(customAssessments.filter((a) => a.id !== assmtId)),
        );
        const deletedIds = new Set<string>(
          JSON.parse(localStorage.getItem("medprep_deleted_assessment_ids") || "[]"),
        );
        deletedIds.add(assmtId);
        localStorage.setItem(
          "medprep_deleted_assessment_ids",
          JSON.stringify(Array.from(deletedIds)),
        );
        return { deleted: true } as T;
      }

      if (pathOnly === "/assessments" && options.method === "POST") {
        if (this.role === "STUDENT") {
          throw new Error("Access denied: Students cannot create assessments.");
        }
        const body = JSON.parse(options.body as string) as CreateAssessmentInput;
        const qBankStored = getStoredQuestionsMerged();
        const versions = body.questionVersionIds
          .map((id) => qBankStored.find((q) => q.currentVersion.id === id)?.currentVersion)
          .filter((v): v is QuestionVersionDto => Boolean(v));

        if (versions.length === 0) {
          throw new Error("No valid published questions selected.");
        }
        const invalid = versions.find(
          (v) => v.examTrack !== body.examTrack || v.reviewStatus !== "PUBLISHED",
        );
        if (invalid) {
          throw new Error(
            "Selected questions must be PUBLISHED and belong to the chosen examination track.",
          );
        }

        const isImat = body.examTrack === "IMAT";
        const newAssessment: FallbackAssessment = {
          id: `assmt-custom-${Date.now()}`,
          title: body.title,
          description:
            body.description ||
            `Faculty-authored ${body.examTrack} evaluation containing ${versions.length} Question Bank items.`,
          examTrack: body.examTrack,
          examYear: body.examYear || 2026,
          assessmentType: body.assessmentType || "TOPIC_PRACTICE",
          questionCount: versions.length,
          durationMinutes: body.durationMinutes || 30,
          maxMarks: Number((versions.length * (isImat ? 1.5 : 4)).toFixed(2)),
          optionCount: isImat ? 5 : 4,
          markingSummary: isImat
            ? "+1.5 Correct / -0.4 Incorrect / 0 Unanswered"
            : "+4 Correct / -1 Incorrect / 0 Unanswered",
          sections: Array.from(new Set(versions.map((v) => v.sectionCode))),
          questions: versions.map((v, idx) => ({
            id: v.questionId,
            questionVersionId: v.id,
            sectionCode: v.sectionCode,
            syllabusNodeId: v.syllabusNodeId ?? null,
            syllabusNodeTitle: v.syllabusNodeTitle ?? null,
            questionNumber: idx + 1,
            stem: v.questionText,
            options: v.options.map((o) => ({
              id: o.id,
              optionKey: o.optionKey,
              text: o.optionText,
            })),
            correctOptionIds: v.options.filter((o) => o.isCorrect).map((o) => o.id),
            explanation: v.explanation,
          })),
        };

        const customAssessments: FallbackAssessment[] = JSON.parse(
          localStorage.getItem("medprep_custom_assessments") || "[]",
        );
        customAssessments.unshift(newAssessment);
        localStorage.setItem("medprep_custom_assessments", JSON.stringify(customAssessments));

        const { questions: _q, ...summary } = newAssessment;
        return summary as T;
      }

      const params = new URLSearchParams(queryStr || "");
      const trackFilter = params.get("examTrack") as ExamTrackCode | null;
      const items: AssessmentSummaryDto[] = getCombinedAssessments()
        .filter((a) => !trackFilter || a.examTrack === trackFilter)
        .map(({ questions: _q, ...summary }) => summary);
      return items as T;
    }

    if (endpoint.startsWith("/attempts")) {
      const attemptsKey = "medprep_fallback_attempts";
      const storedAttempts: Record<
        string,
        {
          profileId?: string;
          submitted?: boolean;
          attempt: AssessmentAttemptDto;
          answers: Record<string, string[]>;
          reviewFlags?: Record<string, boolean>;
          result?: AssessmentResultDto;
        }
      > = JSON.parse(localStorage.getItem(attemptsKey) || "{}");

      const buildSavedAnswersMap = (entry: {
        answers: Record<string, string[]>;
        reviewFlags?: Record<string, boolean>;
      }): AssessmentAttemptDto["savedAnswers"] => {
        const out: NonNullable<AssessmentAttemptDto["savedAnswers"]> = {};
        const keys = new Set([
          ...Object.keys(entry.answers || {}),
          ...Object.keys(entry.reviewFlags || {}),
        ]);
        for (const qId of keys) {
          out[qId] = {
            selectedOptionIds: entry.answers[qId] || [],
            isMarkedForReview: Boolean(entry.reviewFlags?.[qId]),
          };
        }
        return out;
      };

      if (endpoint === "/attempts" && options.method === "POST") {
        const body = JSON.parse(options.body as string) as { assessmentId: string };
        const nowMs = Date.now();
        const activeEntry = Object.values(storedAttempts).find(
          (e) =>
            (e.profileId || storedUser.id) === storedUser.id &&
            e.attempt.assessmentId === body.assessmentId &&
            !e.submitted &&
            !e.result &&
            new Date(e.attempt.serverDeadlineAt).getTime() > nowMs,
        );
        if (activeEntry) {
          const savedAnswers = buildSavedAnswersMap(activeEntry);
          return {
            ...activeEntry.attempt,
            ...(savedAnswers && Object.keys(savedAnswers).length > 0 ? { savedAnswers } : {}),
          } as T;
        }

        const found = getCombinedAssessments().find((a) => a.id === body.assessmentId);
        if (!found) throw new Error(`Assessment not found: ${body.assessmentId}`);

        const attemptId = `att-${nowMs}`;
        const attempt: AssessmentAttemptDto = {
          attemptId,
          assessmentId: found.id,
          title: found.title,
          examTrack: found.examTrack,
          examYear: found.examYear,
          optionCount: found.optionCount,
          totalQuestions: found.questions.length,
          durationMinutes: found.durationMinutes,
          startedAt: new Date(nowMs).toISOString(),
          serverDeadlineAt: new Date(nowMs + found.durationMinutes * 60 * 1000).toISOString(),
          questions: found.questions.map((q) => ({
            id: q.id,
            questionVersionId: q.questionVersionId,
            sectionCode: q.sectionCode,
            syllabusNodeId: q.syllabusNodeId ?? null,
            syllabusNodeTitle: q.syllabusNodeTitle ?? null,
            questionNumber: q.questionNumber,
            stem: q.stem,
            options: q.options,
          })),
        };
        storedAttempts[attemptId] = {
          profileId: storedUser.id,
          submitted: false,
          attempt,
          answers: {},
          reviewFlags: {},
        };
        localStorage.setItem(attemptsKey, JSON.stringify(storedAttempts));
        return attempt as T;
      }

      if (endpoint.endsWith("/answers") && options.method === "PUT") {
        const attemptId = endpoint.replace("/attempts/", "").replace("/answers", "");
        const body = JSON.parse(options.body as string) as AutosaveAnswerBodyInput;
        const entry = storedAttempts[attemptId];
        if (!entry) throw new Error(`Attempt not found: ${attemptId}`);
        entry.answers[body.questionVersionId] = body.selectedOptionIds;
        entry.reviewFlags = entry.reviewFlags || {};
        entry.reviewFlags[body.questionVersionId] = Boolean(body.isMarkedForReview);
        localStorage.setItem(attemptsKey, JSON.stringify(storedAttempts));
        return {
          questionVersionId: body.questionVersionId,
          selectedOptionIds: body.selectedOptionIds,
          isMarkedForReview: body.isMarkedForReview,
          savedAt: new Date().toISOString(),
        } as T;
      }

      if (endpoint.endsWith("/submit") && options.method === "POST") {
        const attemptId = endpoint.replace("/attempts/", "").replace("/submit", "");
        const entry = storedAttempts[attemptId];
        if (!entry) throw new Error(`Attempt not found: ${attemptId}`);
        if (!entry.result) {
          entry.profileId = entry.profileId || storedUser.id;
          entry.submitted = true;
          entry.result = scoreFallbackAttempt(
            entry.attempt,
            entry.answers,
            getCombinedAssessments(),
          );
          localStorage.setItem(attemptsKey, JSON.stringify(storedAttempts));
        }
        return entry.result as T;
      }

      if (endpoint.endsWith("/result")) {
        const attemptId = endpoint.replace("/attempts/", "").replace("/result", "");
        const entry = storedAttempts[attemptId];
        if (!entry?.result) throw new Error("Result not available before submission.");
        return entry.result as T;
      }

      if (!options.method || options.method === "GET") {
        const attemptId = endpoint.replace("/attempts/", "");
        const entry = storedAttempts[attemptId];
        if (!entry) throw new Error(`Attempt not found: ${attemptId}`);
        if (entry.submitted || entry.result) {
          throw new Error("Attempt has already been submitted.");
        }
        const savedAnswers = buildSavedAnswersMap(entry);
        return {
          ...entry.attempt,
          ...(savedAnswers && Object.keys(savedAnswers).length > 0 ? { savedAnswers } : {}),
        } as T;
      }
    }

    // Phase 3: Analytics fallbacks computed strictly from completed assessments
    if (endpoint.startsWith("/analytics")) {
      const [pathOnly, queryStr] = endpoint.split("?");
      const params = new URLSearchParams(queryStr || "");
      const track = (params.get("examTrack") as ExamTrackCode) || "NEET_UG";
      const attemptsKey = "medprep_fallback_attempts";
      const storedAttempts: Record<
        string,
        {
          profileId?: string;
          attempt: AssessmentAttemptDto;
          result?: AssessmentResultDto;
        }
      > = JSON.parse(localStorage.getItem(attemptsKey) || "{}");

      const entries = Object.values(storedAttempts).filter((e) => Boolean(e.result));
      const userResults = entries
        .filter((e) => (e.profileId || storedUser.id) === storedUser.id)
        .map((e) => e.result as AssessmentResultDto);
      const peerResults = entries
        .filter((e) => e.profileId && e.profileId !== storedUser.id)
        .map((e) => e.result as AssessmentResultDto);

      const report = buildFallbackAnalyticsReport(storedUser.id, track, userResults, peerResults);
      if (pathOnly === "/analytics/cohort") {
        const summary: CohortAnalyticsSummaryDto = {
          examTrack: track,
          generatedAt: report.generatedAt,
          totalStudentsEvaluated:
            entries.filter((e) => e.result?.examTrack === track).length > 0
              ? new Set(
                entries
                  .filter((e) => e.result?.examTrack === track)
                  .map((e) => e.profileId || storedUser.id),
              ).size
              : 0,
          totalSubmittedAttempts: entries.filter((e) => e.result?.examTrack === track).length,
          cohortAveragePercentage:
            report.benchmark.cohortAveragePercentage ?? report.overallScorePercentage,
          cohortAverageAccuracyPercentage: report.overallAccuracyPercentage,
          highestRawScore: report.benchmark.studentBestRawScore,
          maxScaleScore: report.benchmark.maxScaleScore,
          sectionHealth: report.sectionBreakdown,
          topWeakTopics: report.revisionIntelligence
            .filter((t) => t.priority !== "LOW")
            .slice(0, 6),
        };
        return summary as T;
      }
      if (pathOnly === "/analytics/radar") {
        return {
          examTrack: report.examTrack,
          overallAccuracyPercentage: report.overallAccuracyPercentage,
          sectionBreakdown: report.sectionBreakdown,
        } as T;
      }
      if (pathOnly === "/analytics/revisions") {
        return {
          examTrack: report.examTrack,
          revisionIntelligence: report.revisionIntelligence,
          strengths: report.strengths,
          focusAreas: report.focusAreas,
        } as T;
      }
      return report as T;
    }

    // Phase 3: Question Bank Authoring & AI Drafts fallbacks
    if (endpoint.startsWith("/questions") || endpoint.startsWith("/question-versions")) {
      if (this.role === "STUDENT") {
        throw new Error("Access denied: Confidential question bank endpoints are restricted.");
      }

      const qKey = "medprep_fallback_questions";
      const stored = getStoredQuestionsMerged();
      const [pathOnly, queryStr] = endpoint.split("?");

      if (pathOnly === "/questions" && (!options.method || options.method === "GET")) {
        const params = new URLSearchParams(queryStr || "");
        const track = params.get("examTrack");
        const filtered = track
          ? stored.filter((q) => q.currentVersion.examTrack === track)
          : stored;
        return filtered as T;
      }

      if (pathOnly === "/questions/bulk" && options.method === "POST") {
        const body = JSON.parse(options.body as string) as BulkQuestionAuthoringInput;
        const publishTarget =
          body.publishCount === undefined
            ? body.questions.length
            : Math.max(0, Math.min(body.questions.length, body.publishCount));
        const nowBase = Date.now();
        const createdItems: QuestionContainerDto[] = [];
        let publishedCount = 0;

        body.questions.forEach((item, index) => {
          const qId = `q-bulk-${nowBase}-${index}`;
          const vId = `qv-bulk-${nowBase}-${index}`;
          const now = new Date(nowBase + index).toISOString();
          const isPub = index < publishTarget;
          if (isPub) publishedCount++;
          const container: QuestionContainerDto = {
            id: qId,
            contentScope: item.contentScope || "INSTITUTION",
            institutionId: "inst-apex-medical",
            currentVersionId: vId,
            versionsCount: 1,
            createdBy: storedUser.id,
            createdAt: now,
            currentVersion: {
              id: vId,
              questionId: qId,
              versionNumber: 1,
              examTrack: item.examTrack,
              examVersionId:
                item.examVersionId ||
                (item.examTrack === "IMAT" ? "ver-imat-2026" : "ver-neet-2026"),
              sectionCode: item.sectionCode,
              syllabusNodeId: item.syllabusNodeId ?? null,
              syllabusNodeTitle: item.syllabusNodeTitle ?? null,
              questionType: item.questionType || "SINGLE_SELECT_MCQ",
              questionText: item.questionText,
              difficulty: item.difficulty,
              options: item.options.map((o, oIdx) => ({
                id: `opt-${vId}-${oIdx}`,
                optionKey: o.optionKey,
                optionText: o.optionText,
                displayOrder: oIdx + 1,
                isCorrect: o.optionKey === item.correctOptionKey,
              })),
              correctOptionKey: item.correctOptionKey,
              explanation: item.explanation,
              sourceReference: item.sourceReference ?? null,
              diagramDataUrl: item.diagramDataUrl ?? null,
              diagramAltText: item.diagramAltText ?? null,
              reviewStatus: isPub ? "PUBLISHED" : "DRAFT",
              reviewComments: null,
              createdBy: storedUser.id,
              reviewedBy: isPub ? storedUser.id : null,
              approvedAt: isPub ? now : null,
              createdAt: now,
            },
          };
          createdItems.push(container);
        });

        const updatedStore = [...createdItems, ...stored];
        localStorage.setItem(qKey, JSON.stringify(updatedStore));
        const resDto: BulkQuestionAuthoringResultDto = {
          createdCount: createdItems.length,
          publishedCount,
          draftCount: createdItems.length - publishedCount,
          items: createdItems,
        };
        return resDto as T;
      }

      if (pathOnly === "/question-versions/bulk-review" && options.method === "POST") {
        const body = JSON.parse(options.body as string) as BulkQuestionVersionReviewInput;
        const statusMap = {
          SUBMIT_FOR_REVIEW: "IN_REVIEW",
          APPROVE: "APPROVED",
          REJECT: "REJECTED",
          PUBLISH: "PUBLISHED",
        } as const;
        const updatedVersions: QuestionVersionDto[] = [];
        const versionSet = new Set(body.versionIds);
        for (const container of stored) {
          if (versionSet.has(container.currentVersion.id)) {
            container.currentVersion.reviewStatus = statusMap[body.decision];
            container.currentVersion.reviewComments = body.comments || null;
            container.currentVersion.reviewedBy = storedUser.id;
            if (body.decision === "PUBLISH" || body.decision === "APPROVE") {
              container.currentVersion.approvedAt = new Date().toISOString();
            }
            updatedVersions.push(container.currentVersion);
          }
        }
        localStorage.setItem(qKey, JSON.stringify(stored));
        return updatedVersions as T;
      }

      if (pathOnly === "/questions" && options.method === "POST") {
        const body = JSON.parse(options.body as string) as QuestionAuthoringInput;
        const qId = `q-${Date.now()}`;
        const vId = `qv-${Date.now()}`;
        const now = new Date().toISOString();
        const container: QuestionContainerDto = {
          id: qId,
          contentScope: body.contentScope || "INSTITUTION",
          institutionId: "inst-apex-medical",
          currentVersionId: vId,
          versionsCount: 1,
          createdBy: storedUser.id,
          createdAt: now,
          currentVersion: {
            id: vId,
            questionId: qId,
            versionNumber: 1,
            examTrack: body.examTrack,
            examVersionId: body.examVersionId,
            sectionCode: body.sectionCode,
            syllabusNodeId: body.syllabusNodeId ?? null,
            syllabusNodeTitle: body.syllabusNodeTitle ?? null,
            questionType: body.questionType,
            questionText: body.questionText,
            difficulty: body.difficulty,
            options: body.options.map((o, idx) => ({
              id: `opt-${vId}-${idx}`,
              optionKey: o.optionKey,
              optionText: o.optionText,
              displayOrder: idx + 1,
              isCorrect: o.optionKey === body.correctOptionKey,
            })),
            correctOptionKey: body.correctOptionKey,
            explanation: body.explanation,
            sourceReference: body.sourceReference ?? null,
            diagramDataUrl: body.diagramDataUrl ?? null,
            diagramAltText: body.diagramAltText ?? null,
            reviewStatus: "DRAFT",
            reviewComments: null,
            createdBy: storedUser.id,
            reviewedBy: null,
            approvedAt: null,
            createdAt: now,
          },
        };
        stored.unshift(container);
        localStorage.setItem(qKey, JSON.stringify(stored));
        return container as T;
      }

      if (pathOnly.endsWith("/versions") && options.method === "POST") {
        const qId = pathOnly.replace("/questions/", "").replace("/versions", "");
        const container = stored.find((q) => q.id === qId);
        if (!container) throw new Error(`Question not found: ${qId}`);
        const body = JSON.parse(options.body as string) as CreateQuestionVersionInput;
        const vId = `qv-${Date.now()}`;
        const now = new Date().toISOString();
        const nextVersion: QuestionVersionDto = {
          id: vId,
          questionId: qId,
          versionNumber: container.versionsCount + 1,
          examTrack: body.examTrack,
          examVersionId: body.examVersionId,
          sectionCode: body.sectionCode,
          syllabusNodeId: body.syllabusNodeId ?? null,
          syllabusNodeTitle: body.syllabusNodeTitle ?? null,
          questionType: body.questionType,
          questionText: body.questionText,
          difficulty: body.difficulty,
          options: body.options.map((o, idx) => ({
            id: `opt-${vId}-${idx}`,
            optionKey: o.optionKey,
            optionText: o.optionText,
            displayOrder: idx + 1,
            isCorrect: o.optionKey === body.correctOptionKey,
          })),
          correctOptionKey: body.correctOptionKey,
          explanation: body.explanation,
          sourceReference: body.sourceReference ?? null,
          diagramDataUrl: body.diagramDataUrl ?? null,
          diagramAltText: body.diagramAltText ?? null,
          reviewStatus: "DRAFT",
          reviewComments: null,
          createdBy: storedUser.id,
          reviewedBy: null,
          approvedAt: null,
          createdAt: now,
        };
        container.currentVersionId = vId;
        container.currentVersion = nextVersion;
        container.versionsCount += 1;
        localStorage.setItem(qKey, JSON.stringify(stored));
        return nextVersion as T;
      }

      if (pathOnly.endsWith("/review") && options.method === "POST") {
        const vId = pathOnly.replace("/question-versions/", "").replace("/review", "");
        const body = JSON.parse(options.body as string) as QuestionVersionReviewInput;
        const container = stored.find((q) => q.currentVersion.id === vId);
        if (!container) throw new Error(`Version not found: ${vId}`);
        const statusMap = {
          SUBMIT_FOR_REVIEW: "IN_REVIEW",
          APPROVE: "APPROVED",
          REJECT: "REJECTED",
          PUBLISH: "PUBLISHED",
        } as const;
        container.currentVersion.reviewStatus = statusMap[body.decision];
        container.currentVersion.reviewComments = body.comments || null;
        container.currentVersion.reviewedBy = storedUser.id;
        localStorage.setItem(qKey, JSON.stringify(stored));
        return container.currentVersion as T;
      }
    }

    if (endpoint.startsWith("/content-bank/ai-drafts")) {
      if (this.role === "STUDENT") {
        throw new Error("Access Denied: Only faculty and administrators can access AI drafting.");
      }
      const aiKey = "medprep_fallback_ai_reviews";
      const reviews: AIDraftReviewItemDto[] = JSON.parse(localStorage.getItem(aiKey) || "[]");

      if (endpoint === "/content-bank/ai-drafts/generate" && options.method === "POST") {
        const body = JSON.parse(options.body as string) as AIDraftGenerateInput;
        const generated = generateFallbackAIDrafts(body);
        const updated = [...generated, ...reviews];
        localStorage.setItem(aiKey, JSON.stringify(updated));
        return {
          jobId: generated[0].generationJobId,
          status: "COMPLETED",
          draftsCount: generated.length,
          drafts: generated.map((g) => ({
            reviewId: g.id,
            questionText: g.draftPayload.questionText,
            difficulty: g.draftPayload.difficulty,
            optionCount: g.draftPayload.options.length,
            reviewStatus: g.reviewStatus,
          })),
        } as T;
      }

      if (endpoint === "/content-bank/ai-drafts/reviews/pending") {
        return reviews.filter((r) => r.reviewStatus === "PENDING") as T;
      }

      const promoteReviewToQuestionBank = (
        reviewItem: AIDraftReviewItemDto,
        status: "APPROVED" | "PUBLISHED",
        edits?: ReviewDecisionInput["edits"],
      ) => {
        const storedQuestions = getStoredQuestionsMerged();
        const qId = `q-ai-${reviewItem.id}`;
        if (storedQuestions.some((q) => q.id === qId)) return;
        const vId = `qv-ai-${reviewItem.id}`;
        const now = new Date().toISOString();
        const qText = edits?.questionText || reviewItem.draftPayload.questionText;
        const expl = edits?.explanation || reviewItem.draftPayload.explanation;
        const container: QuestionContainerDto = {
          id: qId,
          contentScope: "INSTITUTION",
          institutionId: "inst-apex-medical",
          currentVersionId: vId,
          versionsCount: 1,
          createdBy: storedUser.id,
          createdAt: now,
          currentVersion: {
            id: vId,
            questionId: qId,
            versionNumber: 1,
            examTrack: reviewItem.examCode,
            examVersionId: reviewItem.examCode === "IMAT" ? "ver-imat-2026" : "ver-neet-2026",
            sectionCode:
              reviewItem.examCode === "IMAT"
                ? reviewItem.subject.toLowerCase().includes("chem")
                  ? "IMAT_CHEM"
                  : reviewItem.subject.toLowerCase().includes("logic")
                    ? "IMAT_LOGIC"
                    : reviewItem.subject.toLowerCase().includes("math") ||
                      reviewItem.subject.toLowerCase().includes("phys")
                      ? "IMAT_MATH_PHYS"
                      : "IMAT_BIO"
                : reviewItem.subject.toLowerCase().includes("phys")
                  ? "NEET_PHYSICS"
                  : reviewItem.subject.toLowerCase().includes("chem")
                    ? "NEET_CHEMISTRY"
                    : "NEET_BIOLOGY",
            syllabusNodeId: null,
            syllabusNodeTitle: reviewItem.topic,
            questionType: "SINGLE_SELECT_MCQ",
            questionText: qText,
            difficulty: reviewItem.draftPayload.difficulty,
            options: reviewItem.draftPayload.options.map((o, idx) => ({
              id: `opt-${vId}-${idx}`,
              optionKey: o.optionKey,
              optionText: o.optionText,
              displayOrder: idx + 1,
              isCorrect: o.isCorrect,
            })),
            correctOptionKey: reviewItem.draftPayload.correctOptionKey,
            explanation: expl,
            sourceReference: reviewItem.draftPayload.sourceReference || "Groq AI Draft",
            diagramDataUrl: null,
            diagramAltText: null,
            reviewStatus: status,
            reviewComments: null,
            createdBy: storedUser.id,
            reviewedBy: storedUser.id,
            approvedAt: now,
            createdAt: now,
          },
        };
        storedQuestions.unshift(container);
        localStorage.setItem("medprep_fallback_questions", JSON.stringify(storedQuestions));
      };

      if (endpoint === "/content-bank/ai-drafts/reviews/bulk-decide" && options.method === "POST") {
        const body = JSON.parse(options.body as string) as BulkAIReviewDecisionInput;
        const idSet = new Set(body.reviewIds);
        let processed = 0;
        let publishedCount = 0;
        for (let i = 0; i < reviews.length; i++) {
          if (idSet.has(reviews[i].id) && reviews[i].reviewStatus === "PENDING") {
            reviews[i] = {
              ...reviews[i],
              reviewStatus: body.decision === "REJECT" ? "REJECTED" : "APPROVED",
            };
            processed++;
            if (body.decision === "APPROVE") {
              const targetStatus = body.publishApproved ? "PUBLISHED" : "APPROVED";
              if (body.publishApproved) publishedCount++;
              promoteReviewToQuestionBank(reviews[i], targetStatus);
            }
          }
        }
        localStorage.setItem(aiKey, JSON.stringify(reviews));
        return { success: true, processed, publishedCount } as T;
      }

      if (endpoint.endsWith("/decide") && options.method === "POST") {
        const revId = endpoint
          .replace("/content-bank/ai-drafts/reviews/", "")
          .replace("/decide", "");
        const body = JSON.parse(options.body as string) as ReviewDecisionInput;
        const idx = reviews.findIndex((r) => r.id === revId);
        if (idx >= 0) {
          reviews[idx] = {
            ...reviews[idx],
            reviewStatus:
              body.decision === "REJECT" ? "REJECTED" : body.edits ? "EDITED" : "APPROVED",
          };
          localStorage.setItem(aiKey, JSON.stringify(reviews));
          if (body.decision === "APPROVE") {
            promoteReviewToQuestionBank(reviews[idx], "APPROVED", body.edits);
          }
          return { success: true, reviewId: revId, status: reviews[idx].reviewStatus } as T;
        }
        throw new Error(`Review not found: ${revId}`);
      }
    }

    // Batches fallbacks
    if (endpoint.startsWith("/batches")) {
      const bKey = "medprep_batches";
      const now = new Date().toISOString();
      const defaultBatches: BatchDto[] = [
        {
          id: "batch-neet-alpha",
          institutionId: "inst-apex-medical",
          institutionName: "Apex Medical Academy",
          name: "NEET-UG 2026 Alpha Morning Cohort",
          examTrack: "NEET_UG",
          academicCycle: "2026",
          startsOn: "2026-04-01",
          endsOn: "2027-05-05",
          capacity: 120,
          enrolledCount: 84,
          status: "ACTIVE",
          createdAt: now,
        },
        {
          id: "batch-neet-beta",
          institutionId: "inst-apex-medical",
          institutionName: "Apex Medical Academy",
          name: "NEET-UG 2026 Beta Weekend Repeater",
          examTrack: "NEET_UG",
          academicCycle: "2026",
          startsOn: "2026-05-15",
          endsOn: "2027-05-05",
          capacity: 80,
          enrolledCount: 52,
          status: "ACTIVE",
          createdAt: now,
        },
        {
          id: "batch-imat-alpha",
          institutionId: "inst-apex-medical",
          institutionName: "Apex Medical Academy",
          name: "IMAT 2026/27 EU Medical Preparation Batch",
          examTrack: "IMAT",
          academicCycle: "2026-2027",
          startsOn: "2026-06-01",
          endsOn: "2027-09-15",
          capacity: 60,
          enrolledCount: 38,
          status: "ACTIVE",
          createdAt: now,
        },
      ];
      const batches: BatchDto[] = JSON.parse(
        localStorage.getItem(bKey) || JSON.stringify(defaultBatches),
      );
      const enrollKey = `medprep_batch_enrollments_${storedUser.id}`;
      const enrolledBatchIds: string[] = JSON.parse(localStorage.getItem(enrollKey) || "[]");
      const withEnrollment = (list: BatchDto[]) =>
        list.map((b) => ({ ...b, isEnrolled: enrolledBatchIds.includes(b.id) }));
      const [pathOnly, queryStr] = endpoint.split("?");

      if (pathOnly === "/batches" && (!options.method || options.method === "GET")) {
        const track = new URLSearchParams(queryStr || "").get("examTrack") as ExamTrackCode | null;
        return withEnrollment(track ? batches.filter((b) => b.examTrack === track) : batches) as T;
      }
      if (pathOnly === "/batches" && options.method === "POST") {
        if (this.role !== "INSTITUTE_ADMIN" && this.role !== "PLATFORM_ADMIN") {
          throw new Error("Only administrators can add batches.");
        }
        const body = JSON.parse(options.body as string) as CreateBatchInput;
        const created: BatchDto = {
          id: `batch-${Date.now()}`,
          institutionId: "inst-apex-medical",
          institutionName: "Apex Medical Academy",
          name: body.name,
          examTrack: body.examTrack,
          academicCycle: body.academicCycle || "2026-2027",
          startsOn: body.startsOn,
          endsOn: body.endsOn,
          capacity: body.capacity ?? null,
          enrolledCount: 0,
          status: "ACTIVE",
          isEnrolled: false,
          createdAt: new Date().toISOString(),
        };
        batches.unshift(created);
        localStorage.setItem(bKey, JSON.stringify(batches));
        return created as T;
      }
      if (pathOnly.endsWith("/enroll") && options.method === "POST") {
        if (this.role !== "STUDENT") {
          throw new Error("Only student accounts can enroll into batches.");
        }
        const batchId = pathOnly.replace("/batches/", "").replace("/enroll", "");
        const idx = batches.findIndex((b) => b.id === batchId);
        if (idx < 0) throw new Error(`Batch not found: ${batchId}`);
        if (enrolledBatchIds.includes(batchId)) {
          throw new Error("You are already enrolled in this batch.");
        }
        const target = batches[idx];
        if (target.capacity !== null && target.enrolledCount >= target.capacity) {
          throw new Error("Batch enrollment capacity has been reached.");
        }
        const updatedBatch: BatchDto = {
          ...target,
          enrolledCount: target.enrolledCount + 1,
          isEnrolled: true,
        };
        batches[idx] = updatedBatch;
        localStorage.setItem(bKey, JSON.stringify(batches));
        const nextEnrolled = [...enrolledBatchIds, batchId];
        localStorage.setItem(enrollKey, JSON.stringify(nextEnrolled));
        const enrollment: BatchEnrollmentDto = {
          id: `enr-${Date.now()}`,
          batchId,
          profileId: storedUser.id,
          status: "ACTIVE",
          enrolledAt: new Date().toISOString(),
          batch: updatedBatch,
        };
        return enrollment as T;
      }
      if (options.method === "DELETE") {
        if (this.role !== "INSTITUTE_ADMIN" && this.role !== "PLATFORM_ADMIN") {
          throw new Error("Only administrators can delete batches.");
        }
        const batchId = pathOnly.replace("/batches/", "");
        localStorage.setItem(bKey, JSON.stringify(batches.filter((b) => b.id !== batchId)));
        return { deleted: true } as T;
      }
    }

    // Announcements & Community fallbacks
    if (endpoint.startsWith("/communication")) {
      const aKey = "medprep_announcements";
      const pKey = "medprep_community_posts";
      const now = new Date().toISOString();
      const seedAnnouncements: AnnouncementDto[] = [
        {
          id: "ann-neet-schedule-2026",
          title: "NEET-UG 2026 Full-Syllabus Test Window Open",
          body: "New NTA/NMC 2026 Physics, Chemistry, and Biology mock drills and NCERT revision notes are now active under Assessments and Resources. Reach out in the Community Administration Desk for batch enrollment or scheduling questions.",
          examTrack: "NEET_UG",
          priority: "HIGH",
          createdById: "usr-demo-admin",
          createdByName: "Platform & Academic Admin",
          createdByRole: "PLATFORM_ADMIN",
          createdAt: now,
        },
        {
          id: "ann-imat-mur-2026",
          title: "IMAT 2026/27 MUR Decree 1005 Mock Series Updated",
          body: "5-option IMAT practice sets (+1.5 / -0.4 scoring) across Reading & Knowledge, Logical Reasoning, Biology, Chemistry, and Physics & Math are ready.",
          examTrack: "IMAT",
          priority: "NORMAL",
          createdById: "usr-demo-faculty",
          createdByName: "Dr. Ananya Sharma (Faculty)",
          createdByRole: "FACULTY",
          createdAt: now,
        },
      ];
      const seedPosts: CommunityPostDto[] = [
        {
          id: "post-admin-helpdesk-01",
          authorId: "usr-demo-admin",
          authorName: "Platform & Academic Admin",
          authorRole: "PLATFORM_ADMIN",
          category: "ADMINISTRATION",
          examTrack: "ALL",
          title: "Administration Help Desk — Batch Requests, Exam Rules & Support",
          body: "Use this Community & Administration Desk to ask faculty or academic administration about syllabus updates, batch transfers, mock exam schedules, or resource access.",
          status: "OPEN",
          replies: [],
          createdAt: now,
        },
      ];

      const announcements: AnnouncementDto[] = JSON.parse(
        localStorage.getItem(aKey) || JSON.stringify(seedAnnouncements),
      );
      const posts: CommunityPostDto[] = JSON.parse(
        localStorage.getItem(pKey) || JSON.stringify(seedPosts),
      );
      const [pathOnly, queryStr] = endpoint.split("?");
      const track = (new URLSearchParams(queryStr || "").get("examTrack") ||
        "ALL") as CommunicationTrackScope;

      if (
        pathOnly === "/communication/announcements" &&
        (!options.method || options.method === "GET")
      ) {
        return (
          track === "ALL"
            ? announcements
            : announcements.filter((a) => a.examTrack === "ALL" || a.examTrack === track)
        ) as T;
      }
      if (pathOnly === "/communication/announcements" && options.method === "POST") {
        if (this.role === "STUDENT") throw new Error("Access denied.");
        const body = JSON.parse(options.body as string) as CreateAnnouncementInput;
        const created: AnnouncementDto = {
          id: `ann-${Date.now()}`,
          title: body.title,
          body: body.body,
          examTrack: body.examTrack,
          priority: body.priority,
          createdById: storedUser.id,
          createdByName: storedUser.fullName || storedUser.email,
          createdByRole: storedUser.role || this.role,
          createdAt: new Date().toISOString(),
        };
        announcements.unshift(created);
        localStorage.setItem(aKey, JSON.stringify(announcements));
        return created as T;
      }
      if (pathOnly.startsWith("/communication/announcements/") && options.method === "DELETE") {
        if (this.role !== "INSTITUTE_ADMIN" && this.role !== "PLATFORM_ADMIN") {
          throw new Error("Only administrators can delete announcements.");
        }
        const id = pathOnly.replace("/communication/announcements/", "");
        localStorage.setItem(aKey, JSON.stringify(announcements.filter((a) => a.id !== id)));
        return { deleted: true } as T;
      }
      if (
        pathOnly === "/communication/community/posts" &&
        (!options.method || options.method === "GET")
      ) {
        return (
          track === "ALL"
            ? posts
            : posts.filter((p) => p.examTrack === "ALL" || p.examTrack === track)
        ) as T;
      }
      if (pathOnly === "/communication/community/posts" && options.method === "POST") {
        const body = JSON.parse(options.body as string) as CreateCommunityPostInput;
        const created: CommunityPostDto = {
          id: `post-${Date.now()}`,
          authorId: storedUser.id,
          authorName: storedUser.fullName || storedUser.email,
          authorRole: storedUser.role || this.role,
          category: body.category,
          examTrack: body.examTrack,
          title: body.title,
          body: body.body,
          status: "OPEN",
          replies: [],
          createdAt: new Date().toISOString(),
        };
        posts.unshift(created);
        localStorage.setItem(pKey, JSON.stringify(posts));
        return created as T;
      }
      if (pathOnly.endsWith("/replies") && options.method === "POST") {
        const postId = pathOnly
          .replace("/communication/community/posts/", "")
          .replace("/replies", "");
        const body = JSON.parse(options.body as string) as CreateCommunityReplyInput;
        const post = posts.find((p) => p.id === postId);
        if (!post) throw new Error(`Thread not found: ${postId}`);
        const reply: CommunityReplyDto = {
          id: `rep-${Date.now()}`,
          postId,
          authorId: storedUser.id,
          authorName: storedUser.fullName || storedUser.email,
          authorRole: storedUser.role || this.role,
          body: body.body,
          createdAt: new Date().toISOString(),
        };
        post.replies.push(reply);
        localStorage.setItem(pKey, JSON.stringify(posts));
        return reply as T;
      }
      if (pathOnly.endsWith("/status") && options.method === "PATCH") {
        if (this.role === "STUDENT") throw new Error("Access denied.");
        const postId = pathOnly
          .replace("/communication/community/posts/", "")
          .replace("/status", "");
        const body = JSON.parse(options.body as string) as { status: CommunityPostStatus };
        const post = posts.find((p) => p.id === postId);
        if (!post) throw new Error(`Thread not found: ${postId}`);
        post.status = body.status;
        localStorage.setItem(pKey, JSON.stringify(posts));
        return post as T;
      }
      if (
        pathOnly.includes("/replies/") &&
        pathOnly.startsWith("/communication/community/posts/") &&
        options.method === "DELETE"
      ) {
        const rest = pathOnly.replace("/communication/community/posts/", "");
        const [postId, , replyId] = rest.split("/");
        const isAdminRole = this.role === "INSTITUTE_ADMIN" || this.role === "PLATFORM_ADMIN";
        const post = posts.find((p) => p.id === postId);
        const reply = post?.replies.find((r) => r.id === replyId);
        const isStudentOwner = this.role === "STUDENT" && reply?.authorId === storedUser.id;
        if (!isAdminRole && !isStudentOwner) {
          throw new Error(
            "Only administrators or the reply author may delete community chat messages.",
          );
        }
        if (post) {
          post.replies = post.replies.filter((r) => r.id !== replyId);
          localStorage.setItem(pKey, JSON.stringify(posts));
        }
        return { deleted: true } as T;
      }
      if (pathOnly.startsWith("/communication/community/posts/") && options.method === "DELETE") {
        const postId = pathOnly.replace("/communication/community/posts/", "");
        const target = posts.find((p) => p.id === postId);
        const isAdminRole = this.role === "INSTITUTE_ADMIN" || this.role === "PLATFORM_ADMIN";
        const isStudentOwner = this.role === "STUDENT" && target?.authorId === storedUser.id;
        if (!isAdminRole && !isStudentOwner) {
          throw new Error(
            "Faculty cannot delete community posts. Only administrators or the student author may delete a thread.",
          );
        }
        localStorage.setItem(pKey, JSON.stringify(posts.filter((p) => p.id !== postId)));
        return { deleted: true } as T;
      }

      const pollKey = "medprep_community_polls";
      const seedPolls: PollDto[] = [
        {
          id: "poll-mock-window-01",
          question: "Preferred Full-Length Sunday Mock Slot for This Week?",
          examTrack: "ALL",
          options: [
            { id: "opt-morning", label: "09:00 AM IST / CET Morning Slot", voteCount: 18 },
            { id: "opt-afternoon", label: "02:00 PM IST Exam Window", voteCount: 24 },
            { id: "opt-evening", label: "06:30 PM Flexible Timed Slot", voteCount: 11 },
          ],
          totalVotes: 53,
          votedOptionId: null,
          createdById: "usr-demo-admin",
          createdByName: "Platform & Academic Admin",
          createdAt: now,
        },
      ];
      const polls: PollDto[] = JSON.parse(
        localStorage.getItem(pollKey) || JSON.stringify(seedPolls),
      );
      const userVotesKey = `medprep_poll_votes_${storedUser.id}`;
      const userVotes: Record<string, string> = JSON.parse(
        localStorage.getItem(userVotesKey) || "{}",
      );

      if (pathOnly === "/communication/polls" && (!options.method || options.method === "GET")) {
        const track = new URLSearchParams(queryStr || "").get("examTrack") || "ALL";
        const mapped = polls.map((p) => ({
          ...p,
          votedOptionId: userVotes[p.id] ?? null,
        }));
        return (
          track === "ALL"
            ? mapped
            : mapped.filter((p) => p.examTrack === "ALL" || p.examTrack === track)
        ) as T;
      }
      if (pathOnly === "/communication/polls" && options.method === "POST") {
        if (this.role !== "INSTITUTE_ADMIN" && this.role !== "PLATFORM_ADMIN") {
          throw new Error("Only administrators can create community polls.");
        }
        const body = JSON.parse(options.body as string) as CreatePollInput;
        const created: PollDto = {
          id: `poll-${Date.now()}`,
          question: body.question,
          examTrack: body.examTrack,
          options: body.options.map((label, idx) => ({
            id: `opt-${idx + 1}-${Date.now()}`,
            label,
            voteCount: 0,
          })),
          totalVotes: 0,
          votedOptionId: null,
          createdById: storedUser.id,
          createdByName: storedUser.fullName || storedUser.email,
          createdAt: new Date().toISOString(),
        };
        polls.unshift(created);
        localStorage.setItem(pollKey, JSON.stringify(polls));
        return created as T;
      }
      if (pathOnly.endsWith("/vote") && options.method === "POST") {
        const pollId = pathOnly.replace("/communication/polls/", "").replace("/vote", "");
        const body = JSON.parse(options.body as string) as { optionId: string };
        const targetPoll = polls.find((p) => p.id === pollId);
        if (!targetPoll) throw new Error(`Poll not found: ${pollId}`);
        const prevOpt = userVotes[pollId];
        if (prevOpt && prevOpt !== body.optionId) {
          const oldO = targetPoll.options.find((o) => o.id === prevOpt);
          if (oldO && oldO.voteCount > 0) oldO.voteCount -= 1;
        }
        if (prevOpt !== body.optionId) {
          const newO = targetPoll.options.find((o) => o.id === body.optionId);
          if (newO) newO.voteCount += 1;
          userVotes[pollId] = body.optionId;
          localStorage.setItem(userVotesKey, JSON.stringify(userVotes));
        }
        targetPoll.totalVotes = targetPoll.options.reduce((sum, o) => sum + o.voteCount, 0);
        targetPoll.votedOptionId = userVotes[pollId] ?? null;
        localStorage.setItem(pollKey, JSON.stringify(polls));
        return targetPoll as T;
      }
      if (pathOnly.startsWith("/communication/polls/") && options.method === "DELETE") {
        if (this.role !== "INSTITUTE_ADMIN" && this.role !== "PLATFORM_ADMIN") {
          throw new Error("Only administrators can delete polls.");
        }
        const pollId = pathOnly.replace("/communication/polls/", "");
        localStorage.setItem(pollKey, JSON.stringify(polls.filter((p) => p.id !== pollId)));
        return { deleted: true } as T;
      }

      const calKey = "medprep_calendar_events";
      const seedCal: CalendarEventDto[] = [
        {
          id: "cal-neet-mock-2026",
          title: "NEET-UG 2026 Full-Syllabus Simulation Window",
          description:
            "Scheduled 180-minute timed simulation (+4 / -1 NCERT pattern) across Physics, Chemistry & Biology.",
          eventType: "EXAM",
          examTrack: "NEET_UG",
          startsAt: "2026-12-20T09:00:00.000Z",
          endsAt: "2026-12-20T12:00:00.000Z",
          createdById: "usr-demo-admin",
          createdByName: "Platform & Academic Admin",
          createdAt: now,
        },
        {
          id: "cal-imat-doubt-2026",
          title: "IMAT 2026/27 Logical Reasoning & Bio Doubt Clinic",
          description:
            "Faculty live Q&A on 5-option MUR Decree 1005 deductive reasoning strategies.",
          eventType: "DOUBT_SESSION",
          examTrack: "IMAT",
          startsAt: "2026-12-22T14:00:00.000Z",
          endsAt: "2026-12-22T15:30:00.000Z",
          createdById: "usr-demo-faculty",
          createdByName: "Dr. Ananya Sharma (Faculty)",
          createdAt: now,
        },
      ];
      const calEvents: CalendarEventDto[] = JSON.parse(
        localStorage.getItem(calKey) || JSON.stringify(seedCal),
      );
      if (pathOnly === "/communication/calendar" && (!options.method || options.method === "GET")) {
        return (
          track === "ALL"
            ? calEvents
            : calEvents.filter((e) => e.examTrack === "ALL" || e.examTrack === track)
        ) as T;
      }
      if (pathOnly === "/communication/calendar" && options.method === "POST") {
        if (this.role === "STUDENT")
          throw new Error("Only faculty and administrators can schedule events.");
        const body = JSON.parse(options.body as string) as CreateCalendarEventInput;
        const evt: CalendarEventDto = {
          id: `cal-${Date.now()}`,
          title: body.title,
          description: body.description ?? null,
          eventType: body.eventType,
          examTrack: body.examTrack,
          startsAt: body.startsAt,
          endsAt: body.endsAt,
          createdById: storedUser.id,
          createdByName: storedUser.fullName || storedUser.email,
          createdAt: new Date().toISOString(),
        };
        calEvents.push(evt);
        localStorage.setItem(calKey, JSON.stringify(calEvents));
        return evt as T;
      }
      if (pathOnly.startsWith("/communication/calendar/") && options.method === "DELETE") {
        if (this.role !== "INSTITUTE_ADMIN" && this.role !== "PLATFORM_ADMIN") {
          throw new Error("Only administrators can delete calendar events.");
        }
        const id = pathOnly.replace("/communication/calendar/", "");
        localStorage.setItem(calKey, JSON.stringify(calEvents.filter((e) => e.id !== id)));
        return { deleted: true } as T;
      }
    }

    // Phase 5: Study Assistant fallbacks
    if (endpoint.startsWith("/learning/assistant")) {
      const hKey = `medprep_assistant_history_${storedUser.id}`;
      const history: StudyAssistantResponseDto[] = JSON.parse(localStorage.getItem(hKey) || "[]");
      const [pathOnly, queryStr] = endpoint.split("?");

      if (
        pathOnly === "/learning/assistant/history" &&
        (!options.method || options.method === "GET")
      ) {
        const track = new URLSearchParams(queryStr || "").get("examTrack");
        return (track ? history.filter((i) => i.examTrack === track) : history) as T;
      }
      if (pathOnly === "/learning/assistant/ask" && options.method === "POST") {
        const body = JSON.parse(options.body as string) as StudyAssistantAskInput;
        const resolved = resolveFrontendSyllabusQa(
          body.examTrack,
          body.question,
          body.subject,
          body.topic,
        );
        const reply: StudyAssistantResponseDto = {
          id: `tut-${Date.now()}`,
          examTrack: body.examTrack,
          subject: resolved.subject,
          topic: resolved.topic,
          answer: resolved.answer,
          studyTips: resolved.studyTips,
          recommendedAction: resolved.recommendedAction,
          provider: "CURRICULUM_FALLBACK",
          groundingNote: resolved.groundingNote,
          createdAt: new Date().toISOString(),
        };
        const updated = [reply, ...history].slice(0, 30);
        localStorage.setItem(hKey, JSON.stringify(updated));
        return reply as T;
      }
    }

    // Phase 5: Growth Plans, Checkout & Institute Onboarding fallbacks
    if (endpoint.startsWith("/growth")) {
      const plans: SubscriptionPlanDto[] = [
        {
          id: "plan-free-starter",
          code: "FREE_STARTER",
          name: "MedPrep Free Aspirant",
          audience: "STUDENT",
          trackScope: "BOTH",
          monthlyPriceInr: 0,
          annualPriceInr: 0,
          maxStudents: 1,
          features: [
            "Verified NEET-UG 2026 & IMAT 2026/27 syllabus tree tracking",
            "Starter sample notes, DPPs & diagnostic quizzes",
            "Community Help Desk & official announcements",
          ],
        },
        {
          id: "plan-neet-pro",
          code: "NEET_UG_PRO",
          name: "NEET-UG Complete Scholar",
          audience: "STUDENT",
          trackScope: "NEET_UG",
          monthlyPriceInr: 499,
          annualPriceInr: 3999,
          maxStudents: 1,
          isRecommended: true,
          features: [
            "Full 180-question NEET-UG 2026 mock test series (+4 / -1 engine)",
            "NCERT-grounded Groq AI Study Tutor & revision guidance",
            "Unlimited Physics, Chemistry & Biology DPPs and analytics",
          ],
        },
        {
          id: "plan-imat-pro",
          code: "IMAT_PRO",
          name: "IMAT EU Medical Scholar",
          audience: "STUDENT",
          trackScope: "IMAT",
          monthlyPriceInr: 699,
          annualPriceInr: 5499,
          maxStudents: 1,
          features: [
            "Full 60-question 5-option IMAT 2026/27 mocks (+1.5 / -0.4)",
            "Sectional drills for Reading, Logical Reasoning & Sciences",
            "MUR Decree 1005 grounded AI Study Tutor & score benchmarking",
          ],
        },
        {
          id: "plan-dual-pro",
          code: "DUAL_TRACK_PRO",
          name: "NEET-UG + IMAT Dual Track",
          audience: "STUDENT",
          trackScope: "BOTH",
          monthlyPriceInr: 999,
          annualPriceInr: 7999,
          maxStudents: 1,
          features: [
            "Strictly segregated dashboards & analytics for both exams",
            "Full mock banks for both 4-option NEET & 5-option IMAT",
            "Priority Community desk & unlimited AI Study Tutor",
          ],
        },
        {
          id: "plan-inst-starter",
          code: "INSTITUTE_STARTER",
          name: "Institute Cohort License (Up to 250 Learners)",
          audience: "INSTITUTE",
          trackScope: "BOTH",
          monthlyPriceInr: 7999,
          annualPriceInr: 79999,
          maxStudents: 250,
          features: [
            "Dedicated coaching institute tenant & batch management",
            "50-question bulk authoring & Groq AI Faculty Review Queue",
            "Cohort weakness analytics & watermarked resource delivery",
          ],
        },
        {
          id: "plan-inst-growth",
          code: "INSTITUTE_GROWTH",
          name: "Institute Enterprise Scale (Up to 2,000 Learners)",
          audience: "INSTITUTE",
          trackScope: "BOTH",
          monthlyPriceInr: 19999,
          annualPriceInr: 199999,
          maxStudents: 2000,
          isRecommended: true,
          features: [
            "Multi-batch tenant isolation & unlimited faculty seats",
            "Scheduled calendar windows & cohort performance reporting",
            "Dedicated onboarding support & audit readiness",
          ],
        },
      ];

      const [pathOnly, queryStr] = endpoint.split("?");
      const plansKey = "medprep_growth_plans";
      const storedPlans: SubscriptionPlanDto[] = JSON.parse(
        localStorage.getItem(plansKey) || JSON.stringify(plans),
      );
      const subKey = `medprep_subscription_${storedUser.id}`;
      const payKey = `medprep_payments_${storedUser.id}`;
      const allPayKey = "medprep_all_payments";
      const couponsKey = "medprep_coupons";
      const usersKey = "medprep_admin_users";
      const instKey = "medprep_institutes";
      const nowIso = new Date().toISOString();

      const seedCoupons: CouponDto[] = [
        {
          id: "cpn-medprep20",
          code: "MEDPREP20",
          title: "MedPrep Scholar Launch Offer (20% Off)",
          discountCategory: "COUPON_CODE",
          discountType: "PERCENTAGE",
          discountValue: 20,
          referralSource: null,
          applicableAudience: "ALL",
          applicablePlanCode: null,
          maxUses: 1000,
          usedCount: 14,
          expiresAt: null,
          isActive: true,
          createdAt: nowIso,
        },
        {
          id: "cpn-direct500",
          code: "DIRECT500",
          title: "Direct Admin Bursary Discount (INR 500 Off)",
          discountCategory: "DIRECT_DISCOUNT",
          discountType: "FIXED_INR",
          discountValue: 500,
          referralSource: null,
          applicableAudience: "STUDENT",
          applicablePlanCode: "DUAL_TRACK_PRO",
          maxUses: 500,
          usedCount: 6,
          expiresAt: null,
          isActive: true,
          createdAt: nowIso,
        },
        {
          id: "cpn-apexref15",
          code: "APEXREF15",
          title: "Apex Medical Academy Referral Discount (15% Off)",
          discountCategory: "REFERRAL_DISCOUNT",
          discountType: "PERCENTAGE",
          discountValue: 15,
          referralSource: "APEX2026",
          applicableAudience: "ALL",
          applicablePlanCode: null,
          maxUses: null,
          usedCount: 9,
          expiresAt: null,
          isActive: true,
          createdAt: nowIso,
        },
      ];
      const coupons: CouponDto[] = JSON.parse(
        localStorage.getItem(couponsKey) || JSON.stringify(seedCoupons),
      );

      const seedInstitutes: InstituteDto[] = [
        {
          id: "inst-apex-medical",
          name: "Apex Medical Academy",
          code: "APEX_MED",
          city: "New Delhi",
          country: "India",
          adminEmail: "admin@apex.medprep.app",
          supportedTracks: "BOTH",
          seatLimit: 500,
          enrolledStudents: 174,
          status: "ACTIVE",
          createdAt: nowIso,
        },
      ];
      const institutes: InstituteDto[] = JSON.parse(
        localStorage.getItem(instKey) || JSON.stringify(seedInstitutes),
      );

      const computeDiscount = (
        plan: SubscriptionPlanDto,
        billingCycle: "MONTHLY" | "ANNUAL",
        couponCode?: string | null,
        referralSource?: string | null,
      ): DiscountPreviewDto => {
        const originalAmountInr =
          billingCycle === "ANNUAL" ? plan.annualPriceInr : plan.monthlyPriceInr;
        const cleanCode = couponCode?.trim().toUpperCase() || null;
        const cleanRef = referralSource?.trim().toUpperCase() || null;
        const activeEligible = coupons.filter(
          (c) =>
            c.isActive &&
            (c.applicableAudience === "ALL" || c.applicableAudience === plan.audience) &&
            (!c.applicablePlanCode || c.applicablePlanCode.toUpperCase() === plan.code) &&
            (c.maxUses == null || c.usedCount < c.maxUses),
        );
        const candidates: CouponDto[] = [];
        if (cleanCode) {
          const found = activeEligible.find((c) => c.code.toUpperCase() === cleanCode);
          if (!found) throw new Error(`Invalid or inactive coupon code: ${cleanCode}`);
          candidates.push(found);
        }
        if (cleanRef) {
          const refMatch = activeEligible.find(
            (c) =>
              c.discountCategory === "REFERRAL_DISCOUNT" &&
              (c.referralSource?.toUpperCase() === cleanRef || c.code.toUpperCase() === cleanRef),
          );
          if (refMatch) candidates.push(refMatch);
        }
        candidates.push(...activeEligible.filter((c) => c.discountCategory === "DIRECT_DISCOUNT"));

        let matched: CouponDto | null = null;
        let discountAppliedInr = 0;
        for (const c of candidates) {
          const rawDiscount =
            c.discountType === "PERCENTAGE"
              ? Math.round((originalAmountInr * c.discountValue) / 100)
              : Math.round(c.discountValue);
          const capped = Math.min(originalAmountInr, Math.max(0, rawDiscount));
          if (capped > discountAppliedInr) {
            discountAppliedInr = capped;
            matched = c;
          }
        }
        if (!matched) {
          return {
            planCode: plan.code,
            billingCycle,
            originalAmountInr,
            discountAppliedInr: 0,
            finalAmountInr: originalAmountInr,
            appliedCouponCode: null,
            appliedCategory: null,
            referralSource: cleanRef,
            message: "No discount code applied.",
          };
        }
        return {
          planCode: plan.code,
          billingCycle,
          originalAmountInr,
          discountAppliedInr,
          finalAmountInr: Math.max(0, originalAmountInr - discountAppliedInr),
          appliedCouponCode: matched.code,
          appliedCategory: matched.discountCategory,
          referralSource: matched.referralSource || cleanRef,
          message: `${matched.title} applied (-INR ${discountAppliedInr.toLocaleString("en-IN")}).`,
        };
      };

      if (pathOnly === "/growth/plans" && (!options.method || options.method === "GET")) {
        const audience = new URLSearchParams(queryStr || "").get("audience");
        return (audience ? storedPlans.filter((p) => p.audience === audience) : storedPlans) as T;
      }
      if (pathOnly === "/growth/plans" && options.method === "POST") {
        if (this.role !== "INSTITUTE_ADMIN" && this.role !== "PLATFORM_ADMIN") {
          throw new Error("Only administrators can create plans.");
        }
        const body = JSON.parse(options.body as string) as CreatePlanInput;
        const created: SubscriptionPlanDto = {
          id: `plan-${Date.now()}`,
          code: body.code.toUpperCase(),
          name: body.name,
          audience: body.audience,
          trackScope: body.trackScope,
          monthlyPriceInr: body.monthlyPriceInr,
          annualPriceInr: body.annualPriceInr,
          maxStudents: body.maxStudents ?? null,
          features: body.features,
        };
        storedPlans.unshift(created);
        localStorage.setItem(plansKey, JSON.stringify(storedPlans));
        return created as T;
      }
      if (pathOnly.startsWith("/growth/plans/") && options.method === "DELETE") {
        if (this.role !== "INSTITUTE_ADMIN" && this.role !== "PLATFORM_ADMIN") {
          throw new Error("Only administrators can delete plans.");
        }
        const code = pathOnly.replace("/growth/plans/", "").toUpperCase();
        localStorage.setItem(plansKey, JSON.stringify(storedPlans.filter((p) => p.code !== code)));
        return { deleted: true } as T;
      }
      if (pathOnly === "/growth/coupons" && (!options.method || options.method === "GET")) {
        return coupons as T;
      }
      if (pathOnly === "/growth/coupons/validate" && options.method === "POST") {
        const body = JSON.parse(options.body as string) as ValidateDiscountInput;
        const plan = storedPlans.find((p) => p.code === body.planCode);
        if (!plan) throw new Error(`Plan not found: ${body.planCode}`);
        return computeDiscount(plan, body.billingCycle, body.couponCode, body.referralSource) as T;
      }
      if (pathOnly === "/growth/coupons" && options.method === "POST") {
        if (this.role !== "INSTITUTE_ADMIN" && this.role !== "PLATFORM_ADMIN") {
          throw new Error("Only administrators can create coupons.");
        }
        const body = JSON.parse(options.body as string) as CreateCouponInput;
        const created: CouponDto = {
          id: `cpn-${Date.now()}`,
          code: body.code.toUpperCase(),
          title: body.title,
          discountCategory: body.discountCategory,
          discountType: body.discountType,
          discountValue: body.discountValue,
          referralSource: body.referralSource ? body.referralSource.toUpperCase() : null,
          applicableAudience: body.applicableAudience,
          applicablePlanCode: body.applicablePlanCode
            ? body.applicablePlanCode.toUpperCase()
            : null,
          maxUses: body.maxUses ?? null,
          usedCount: 0,
          expiresAt: body.expiresAt ?? null,
          isActive: true,
          createdAt: new Date().toISOString(),
        };
        coupons.unshift(created);
        localStorage.setItem(couponsKey, JSON.stringify(coupons));
        return created as T;
      }
      if (
        pathOnly.startsWith("/growth/coupons/") &&
        pathOnly.endsWith("/status") &&
        options.method === "PATCH"
      ) {
        const id = pathOnly.replace("/growth/coupons/", "").replace("/status", "");
        const body = JSON.parse(options.body as string) as { isActive: boolean };
        const updated = coupons.map((c) => (c.id === id ? { ...c, isActive: body.isActive } : c));
        localStorage.setItem(couponsKey, JSON.stringify(updated));
        return updated.find((c) => c.id === id) as T;
      }
      if (pathOnly.startsWith("/growth/coupons/") && options.method === "DELETE") {
        const id = pathOnly.replace("/growth/coupons/", "");
        localStorage.setItem(couponsKey, JSON.stringify(coupons.filter((c) => c.id !== id)));
        return { deleted: true } as T;
      }
      if (pathOnly === "/growth/subscriptions/me") {
        const raw = localStorage.getItem(subKey);
        return (raw ? JSON.parse(raw) : null) as T;
      }
      if (pathOnly === "/growth/payments/me") {
        return JSON.parse(localStorage.getItem(payKey) || "[]") as T;
      }
      if (pathOnly === "/growth/checkout" && options.method === "POST") {
        const body = JSON.parse(options.body as string) as CreateCheckoutInput;
        const plan = storedPlans.find((p) => p.code === body.planCode);
        if (!plan) throw new Error(`Subscription plan not found: ${body.planCode}`);
        if (
          plan.audience === "INSTITUTE" &&
          this.role !== "INSTITUTE_ADMIN" &&
          this.role !== "PLATFORM_ADMIN"
        ) {
          throw new Error(
            "Only institute or platform administrators can activate institute plans.",
          );
        }
        const preview = computeDiscount(
          plan,
          body.billingCycle,
          body.couponCode,
          body.referralSource,
        );
        const nowMs = Date.now();
        const ref = `MP-${body.paymentMethod}-${String(nowMs).slice(-6)}`;
        const subscription: SubscriptionDto = {
          id: `sub-${nowMs}`,
          subscriberId: storedUser.id,
          subscriberType: plan.audience,
          planCode: plan.code,
          planName: plan.name,
          trackScope: plan.trackScope,
          billingCycle: body.billingCycle,
          status: "ACTIVE",
          originalAmountInr: preview.originalAmountInr,
          discountAppliedInr: preview.discountAppliedInr,
          appliedCouponCode: preview.appliedCouponCode,
          referralSource: preview.referralSource,
          amountPaidInr: preview.finalAmountInr,
          currency: "INR",
          startedAt: new Date(nowMs).toISOString(),
          expiresAt: new Date(
            nowMs + (body.billingCycle === "ANNUAL" ? 365 : 30) * 86400000,
          ).toISOString(),
          transactionRef: ref,
        };
        const payment: PaymentTransactionDto = {
          id: `pay-${nowMs}`,
          subscriptionId: subscription.id,
          subscriberId: storedUser.id,
          planCode: plan.code,
          originalAmountInr: preview.originalAmountInr,
          discountAppliedInr: preview.discountAppliedInr,
          appliedCouponCode: preview.appliedCouponCode,
          referralSource: preview.referralSource,
          amountInr: preview.finalAmountInr,
          currency: "INR",
          paymentMethod: body.paymentMethod,
          status: "SUCCEEDED",
          referenceCode: ref,
          createdAt: new Date(nowMs).toISOString(),
        };
        const existingPayments: PaymentTransactionDto[] = JSON.parse(
          localStorage.getItem(payKey) || "[]",
        );
        const allPayments: PaymentTransactionDto[] = JSON.parse(
          localStorage.getItem(allPayKey) || "[]",
        );
        localStorage.setItem(subKey, JSON.stringify(subscription));
        localStorage.setItem(payKey, JSON.stringify([payment, ...existingPayments]));
        localStorage.setItem(allPayKey, JSON.stringify([payment, ...allPayments]));
        return { subscription, payment } as T;
      }
      if (pathOnly === "/growth/admin/users" && (!options.method || options.method === "GET")) {
        return getMergedDirectory() as T;
      }
      if (pathOnly === "/growth/admin/users" && options.method === "POST") {
        const body = JSON.parse(options.body as string) as AdminCreateUserInput;
        const dir = getMergedDirectory();
        const emailLower = body.email.trim().toLowerCase();
        if (dir.some((u) => u.email.toLowerCase() === emailLower)) {
          throw new Error(`An account with email '${emailLower}' already exists.`);
        }
        const id = `usr-${Date.now()}`;
        unmarkEmailDeleted(emailLower);
        const created: AdminUserDto = {
          id,
          fullName: body.fullName,
          email: emailLower,
          role: body.role,
          examTracks: body.examTrack === "BOTH" ? ["NEET_UG", "IMAT"] : [body.examTrack],
          institutionId: body.institutionId ?? null,
          referralCode:
            body.role === "CONSULTANT_AGENT"
              ? body.referralCode?.trim().toUpperCase() || `REF_${String(Date.now()).slice(-4)}`
              : body.referralCode?.trim().toUpperCase() || null,
          status: "ACTIVE",
          createdAt: new Date().toISOString(),
        };
        dir.unshift(created);
        unmarkEmailDeleted(emailLower);
        localStorage.setItem(usersKey, JSON.stringify(dir));
        passMap[emailLower] = body.password || "MedPrep@2026";
        localStorage.setItem(passMapKey, JSON.stringify(passMap));
        return created as T;
      }
      if (pathOnly.endsWith("/approve") && pathOnly.startsWith("/growth/admin/users/") && options.method === "POST") {
        if (this.role !== "PLATFORM_ADMIN" && this.role !== "INSTITUTE_ADMIN") {
          throw new Error("Only administrators can approve user accounts.");
        }
        const id = decodeURIComponent(
          pathOnly.replace("/growth/admin/users/", "").replace("/approve", ""),
        );
        const dir = getMergedDirectory();
        const idx = dir.findIndex((u) => u.id === id);
        if (idx < 0) throw new Error(`User not found: ${id}`);
        const updated: AdminUserDto = { ...dir[idx], status: "ACTIVE" };
        dir[idx] = updated;
        localStorage.setItem(usersKey, JSON.stringify(dir));
        return withSafeResetFlags(updated) as T;
      }
      if (pathOnly.endsWith("/status") && pathOnly.startsWith("/growth/admin/users/") && options.method === "PATCH") {
        if (this.role !== "PLATFORM_ADMIN" && this.role !== "INSTITUTE_ADMIN") {
          throw new Error("Only administrators can update user status.");
        }
        const id = decodeURIComponent(
          pathOnly.replace("/growth/admin/users/", "").replace("/status", ""),
        );
        const body = JSON.parse(options.body as string) as { status: AdminUserDto["status"] };
        const dir = getMergedDirectory();
        const idx = dir.findIndex((u) => u.id === id);
        if (idx < 0) throw new Error(`User not found: ${id}`);
        const updated: AdminUserDto = { ...dir[idx], status: body.status };
        dir[idx] = updated;
        localStorage.setItem(usersKey, JSON.stringify(dir));
        return withSafeResetFlags(updated) as T;
      }
      if (pathOnly.endsWith("/reset-code") && pathOnly.startsWith("/growth/admin/users/") && options.method === "POST") {
        if (this.role !== "PLATFORM_ADMIN" && this.role !== "INSTITUTE_ADMIN") {
          throw new Error("Only administrators can issue password reset codes.");
        }
        const id = decodeURIComponent(
          pathOnly.replace("/growth/admin/users/", "").replace("/reset-code", ""),
        );
        const dir = getMergedDirectory();
        const target = dir.find((u) => u.id === id);
        if (!target) throw new Error(`User not found: ${id}`);
        const emailLower = target.email.toLowerCase();
        const resetCode = generateLocalResetCode();
        const reqs = getResetRequests();
        reqs.add(emailLower);
        saveResetRequests(reqs);
        const codes = getResetCodes();
        codes[emailLower] = { code: resetCode, attempts: 0 };
        saveResetCodes(codes);
        return { resetCode, user: withSafeResetFlags(target) } as T;
      }
      if (pathOnly.endsWith("/reset-password") && pathOnly.startsWith("/growth/admin/users/") && options.method === "POST") {
        if (this.role !== "PLATFORM_ADMIN" && this.role !== "INSTITUTE_ADMIN") {
          throw new Error("Only administrators can reset user passwords.");
        }
        const id = decodeURIComponent(
          pathOnly.replace("/growth/admin/users/", "").replace("/reset-password", ""),
        );
        const body = JSON.parse(options.body as string) as { newPassword: string };
        const dir = getMergedDirectory();
        const target = dir.find((u) => u.id === id);
        if (!target) throw new Error(`User not found: ${id}`);
        const emailLower = target.email.toLowerCase();
        passMap[emailLower] = body.newPassword;
        localStorage.setItem(passMapKey, JSON.stringify(passMap));
        const reqs = getResetRequests();
        reqs.delete(emailLower);
        saveResetRequests(reqs);
        const codes = getResetCodes();
        delete codes[emailLower];
        saveResetCodes(codes);
        return withSafeResetFlags(target) as T;
      }
      if (pathOnly.endsWith("/suspend-admin") && pathOnly.startsWith("/growth/admin/users/") && options.method === "POST") {
        if (this.role !== "PLATFORM_ADMIN" && this.role !== "INSTITUTE_ADMIN") {
          throw new Error("Only administrators can suspend administrator accounts.");
        }
        const id = decodeURIComponent(
          pathOnly.replace("/growth/admin/users/", "").replace("/suspend-admin", ""),
        );
        const dir = getMergedDirectory();
        const target = dir.find((u) => u.id === id);
        if (!target) throw new Error(`Administrator not found: ${id}`);
        markEmailDeleted(target.email);
        const remaining = dir.filter((u) => u.id !== id);
        localStorage.setItem(usersKey, JSON.stringify(remaining));
        delete passMap[target.email.toLowerCase()];
        localStorage.setItem(passMapKey, JSON.stringify(passMap));
        const hasEnrolledPlatformAdmin = remaining.some(
          (u) => u.role === "PLATFORM_ADMIN" && u.id !== "usr-demo-admin",
        );
        if (!hasEnrolledPlatformAdmin) {
          localStorage.removeItem("medprep_initial_admin_registered");
        }
        return {
          deletedSelf: this.token === id,
          adminRegistrationOpen: !hasEnrolledPlatformAdmin,
        } as T;
      }
      if (pathOnly.startsWith("/growth/admin/users/") && options.method === "DELETE") {
        if (this.role !== "PLATFORM_ADMIN" && this.role !== "INSTITUTE_ADMIN") {
          throw new Error("Only administrators can delete user accounts.");
        }
        const id = decodeURIComponent(pathOnly.replace("/growth/admin/users/", ""));
        const dir = getMergedDirectory();
        const target = dir.find((u) => u.id === id);
        if (!target) {
          throw new Error(`User not found: ${id}`);
        }
        markEmailDeleted(target.email);
        localStorage.setItem(usersKey, JSON.stringify(dir.filter((u) => u.id !== id)));
        delete passMap[target.email.toLowerCase()];
        localStorage.setItem(passMapKey, JSON.stringify(passMap));
        if (target.role === "PLATFORM_ADMIN") {
          localStorage.removeItem("medprep_initial_admin_registered");
        }
        return { deleted: true } as T;
      }
      if (pathOnly === "/growth/admin/payments" && (!options.method || options.method === "GET")) {
        return JSON.parse(localStorage.getItem(allPayKey) || "[]") as T;
      }
      if (pathOnly === "/growth/admin/payments" && options.method === "POST") {
        const body = JSON.parse(options.body as string) as AdminCreatePaymentInput;
        const allPayments: PaymentTransactionDto[] = JSON.parse(
          localStorage.getItem(allPayKey) || "[]",
        );
        const nowMs = Date.now();
        const payment: PaymentTransactionDto = {
          id: `pay-${nowMs}`,
          subscriptionId: `sub-adm-${nowMs}`,
          subscriberId: body.subscriberId,
          planCode: body.planCode,
          originalAmountInr: body.amountInr,
          discountAppliedInr: 0,
          appliedCouponCode: body.couponCode || null,
          referralSource: body.referralSource || null,
          amountInr: body.amountInr,
          currency: "INR",
          paymentMethod: body.paymentMethod,
          status: "SUCCEEDED",
          referenceCode: `ADM-${String(nowMs).slice(-6)}`,
          createdAt: new Date(nowMs).toISOString(),
        };
        localStorage.setItem(allPayKey, JSON.stringify([payment, ...allPayments]));
        return payment as T;
      }
      if (pathOnly.startsWith("/growth/admin/payments/") && options.method === "DELETE") {
        const id = pathOnly.replace("/growth/admin/payments/", "");
        const allPayments: PaymentTransactionDto[] = JSON.parse(
          localStorage.getItem(allPayKey) || "[]",
        );
        localStorage.setItem(allPayKey, JSON.stringify(allPayments.filter((p) => p.id !== id)));
        return { deleted: true } as T;
      }
      if (pathOnly === "/growth/institutes" && (!options.method || options.method === "GET")) {
        return institutes as T;
      }
      if (pathOnly === "/growth/institutes" && options.method === "POST") {
        if (this.role !== "PLATFORM_ADMIN" && this.role !== "INSTITUTE_ADMIN") {
          throw new Error("Only administrators can onboard additional coaching institutes.");
        }
        const body = JSON.parse(options.body as string) as OnboardInstituteInput;
        if (institutes.some((i) => i.code.toUpperCase() === body.code.trim().toUpperCase())) {
          throw new Error(`Institute code '${body.code.toUpperCase()}' already exists.`);
        }
        const created: InstituteDto = {
          id: `inst-${Date.now()}`,
          name: body.name,
          code: body.code.toUpperCase(),
          city: body.city,
          country: body.country,
          adminEmail: body.adminEmail,
          supportedTracks: body.supportedTracks,
          seatLimit: body.seatLimit,
          enrolledStudents: 0,
          status: "ACTIVE",
          createdAt: new Date().toISOString(),
        };
        institutes.unshift(created);
        localStorage.setItem(instKey, JSON.stringify(institutes));
        return created as T;
      }
      if (pathOnly.endsWith("/status") && options.method === "PATCH") {
        if (this.role !== "PLATFORM_ADMIN" && this.role !== "INSTITUTE_ADMIN") {
          throw new Error("Only administrators can change institute status.");
        }
        const instId = pathOnly.replace("/growth/institutes/", "").replace("/status", "");
        const body = JSON.parse(options.body as string) as { status: "ACTIVE" | "SUSPENDED" };
        const updated = institutes.map((i) =>
          i.id === instId ? { ...i, status: body.status } : i,
        );
        localStorage.setItem(instKey, JSON.stringify(updated));
        const found = updated.find((i) => i.id === instId);
        if (!found) throw new Error(`Institute not found: ${instId}`);
        return found as T;
      }
      if (pathOnly.startsWith("/growth/institutes/") && options.method === "DELETE") {
        if (this.role !== "PLATFORM_ADMIN" && this.role !== "INSTITUTE_ADMIN") {
          throw new Error("Only administrators can delete institutes.");
        }
        const instId = pathOnly.replace("/growth/institutes/", "");
        localStorage.setItem(instKey, JSON.stringify(institutes.filter((i) => i.id !== instId)));
        return { deleted: true } as T;
      }
    }

    throw new Error(`Endpoint ${endpoint} not handled in fallback.`);
  }

  // Identity methods
  public async getMe(): Promise<CurrentUserDto> {
    return this.request<CurrentUserDto>("/identity/me");
  }

  public async updateMe(input: UpdateProfileInput): Promise<CurrentUserDto> {
    return this.request<CurrentUserDto>("/identity/me", {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }

  public async getExamAccesses(): Promise<ExamAccessDto[]> {
    return this.request<ExamAccessDto[]>("/identity/me/exam-access");
  }

  public async selectExamTrack(input: {
    trackCode: TrackSelectionChoice;
    examYear: number;
  }): Promise<ExamAccessDto[]> {
    if (input.trackCode === "BOTH") {
      const [neet, imat] = await Promise.all([
        this.request<ExamAccessDto>("/identity/me/exam-access", {
          method: "POST",
          body: JSON.stringify({ trackCode: "NEET_UG", examYear: input.examYear }),
        }),
        this.request<ExamAccessDto>("/identity/me/exam-access", {
          method: "POST",
          body: JSON.stringify({ trackCode: "IMAT", examYear: input.examYear }),
        }),
      ]);
      return [neet, imat];
    } else {
      const res = await this.request<ExamAccessDto>("/identity/me/exam-access", {
        method: "POST",
        body: JSON.stringify(input),
      });
      return [res];
    }
  }

  public async switchExamYear(
    accessId: string,
    input: SwitchExamYearInput,
  ): Promise<ExamAccessDto> {
    return this.request<ExamAccessDto>(`/identity/me/exam-access/${accessId}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  }

  // Phase 2: Learning Progress methods
  public async getLearningProgress(): Promise<TopicProgressDto[]> {
    return this.request<TopicProgressDto[]>("/learning/progress");
  }

  public async getStudentProgressSummaries(
    examTrack?: ExamTrackCode,
  ): Promise<StudentLearningSummaryDto[]> {
    const qs = examTrack ? `?examTrack=${encodeURIComponent(examTrack)}` : "";
    return this.request<StudentLearningSummaryDto[]>(`/learning/progress/students${qs}`);
  }

  public async updateTopicProgress(
    syllabusNodeId: string,
    status: ProgressStatus,
    metadata?: {
      examTrack?: ExamTrackCode;
      subjectName?: string;
      chapterId?: string;
      chapterTitle?: string;
      topicTitle?: string;
    },
  ): Promise<TopicProgressDto> {
    return this.request<TopicProgressDto>(
      `/learning/progress/${encodeURIComponent(syllabusNodeId)}`,
      {
        method: "PUT",
        body: JSON.stringify({ status, ...metadata }),
      },
    );
  }

  // Phase 2: Resources, Signed Access & Upload methods
  public async getResources(filters?: {
    examTrack?: ExamTrackCode;
    resourceType?: ResourceType;
  }): Promise<ResourceMetadataDto[]> {
    const params = new URLSearchParams();
    if (filters?.examTrack) params.set("examTrack", filters.examTrack);
    if (filters?.resourceType) params.set("resourceType", filters.resourceType);
    const qs = params.toString();
    return this.request<ResourceMetadataDto[]>(qs ? `/resources?${qs}` : "/resources");
  }

  public async getResourceSignedAccess(
    resourceId: string,
  ): Promise<{ resource: ResourceMetadataDto; access: SignedUrlResponseDto }> {
    return this.request<{ resource: ResourceMetadataDto; access: SignedUrlResponseDto }>(
      `/resources/${encodeURIComponent(resourceId)}`,
    );
  }

  public async createResource(input: CreateResourceInput): Promise<ResourceMetadataDto> {
    return this.request<ResourceMetadataDto>("/resources", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async publishResource(resourceId: string): Promise<ResourceMetadataDto> {
    return this.request<ResourceMetadataDto>(
      `/resources/${encodeURIComponent(resourceId)}/publish`,
      {
        method: "POST",
        body: JSON.stringify({}),
      },
    );
  }

  // Phase 2 & 3: Assessment Engine methods
  public async listAssessments(examTrack?: ExamTrackCode): Promise<AssessmentSummaryDto[]> {
    const qs = examTrack ? `?examTrack=${encodeURIComponent(examTrack)}` : "";
    return this.request<AssessmentSummaryDto[]>(`/assessments${qs}`);
  }

  public async createAssessment(input: CreateAssessmentInput): Promise<AssessmentSummaryDto> {
    return this.request<AssessmentSummaryDto>("/assessments", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async startAttempt(assessmentId: string): Promise<AssessmentAttemptDto> {
    return this.request<AssessmentAttemptDto>("/attempts", {
      method: "POST",
      body: JSON.stringify({ assessmentId }),
    });
  }

  public async getAttempt(attemptId: string): Promise<AssessmentAttemptDto> {
    return this.request<AssessmentAttemptDto>(`/attempts/${encodeURIComponent(attemptId)}`);
  }

  public async autosaveAnswer(
    attemptId: string,
    input: AutosaveAnswerBodyInput,
  ): Promise<{ questionVersionId: string; savedAt: string }> {
    return this.request<{ questionVersionId: string; savedAt: string }>(
      `/attempts/${encodeURIComponent(attemptId)}/answers`,
      {
        method: "PUT",
        body: JSON.stringify(input),
      },
    );
  }

  public async submitAttempt(attemptId: string): Promise<AssessmentResultDto> {
    return this.request<AssessmentResultDto>(`/attempts/${encodeURIComponent(attemptId)}/submit`, {
      method: "POST",
      body: JSON.stringify({
        attemptId,
        clientFinishedAt: new Date().toISOString(),
      }),
    });
  }

  public async getAttemptResult(attemptId: string): Promise<AssessmentResultDto> {
    return this.request<AssessmentResultDto>(`/attempts/${encodeURIComponent(attemptId)}/result`);
  }

  // Phase 3: Question Bank Authoring & AI Drafting methods
  public async listQuestions(examTrack?: ExamTrackCode): Promise<QuestionContainerDto[]> {
    const qs = examTrack ? `?examTrack=${encodeURIComponent(examTrack)}` : "";
    return this.request<QuestionContainerDto[]>(`/questions${qs}`);
  }

  public async createQuestion(input: QuestionAuthoringInput): Promise<QuestionContainerDto> {
    return this.request<QuestionContainerDto>("/questions", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async createQuestionsBulk(
    input: BulkQuestionAuthoringInput,
  ): Promise<BulkQuestionAuthoringResultDto> {
    return this.request<BulkQuestionAuthoringResultDto>("/questions/bulk", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async bulkReviewQuestionVersions(
    input: BulkQuestionVersionReviewInput,
  ): Promise<QuestionVersionDto[]> {
    return this.request<QuestionVersionDto[]>("/question-versions/bulk-review", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async createQuestionVersion(
    questionId: string,
    input: CreateQuestionVersionInput,
  ): Promise<QuestionVersionDto> {
    return this.request<QuestionVersionDto>(
      `/questions/${encodeURIComponent(questionId)}/versions`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  }

  public async reviewQuestionVersion(
    versionId: string,
    input: QuestionVersionReviewInput,
  ): Promise<QuestionVersionDto> {
    return this.request<QuestionVersionDto>(
      `/question-versions/${encodeURIComponent(versionId)}/review`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  }

  public async generateAIDrafts(input: AIDraftGenerateInput): Promise<{
    jobId: string;
    status: string;
    draftsCount: number;
  }> {
    return this.request("/content-bank/ai-drafts/generate", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async getPendingAIReviews(): Promise<AIDraftReviewItemDto[]> {
    return this.request<AIDraftReviewItemDto[]>("/content-bank/ai-drafts/reviews/pending");
  }

  public async decideAIReview(
    reviewId: string,
    input: ReviewDecisionInput,
  ): Promise<{ success: boolean; reviewId: string; status: string }> {
    return this.request(`/content-bank/ai-drafts/reviews/${encodeURIComponent(reviewId)}/decide`, {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async bulkDecideAIReviews(
    input: BulkAIReviewDecisionInput,
  ): Promise<{ success: boolean; processed: number; publishedCount: number }> {
    return this.request("/content-bank/ai-drafts/reviews/bulk-decide", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  // Phase 3 Analytics & Revision Intelligence
  public async getAnalyticsOverview(examTrack: ExamTrackCode): Promise<StudentAnalyticsReportDto> {
    return this.request<StudentAnalyticsReportDto>(
      `/analytics/overview?examTrack=${encodeURIComponent(examTrack)}`,
    );
  }

  public async deleteResource(resourceId: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(`/resources/${encodeURIComponent(resourceId)}`, {
      method: "DELETE",
    });
  }

  public async deleteAssessment(assessmentId: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(`/assessments/${encodeURIComponent(assessmentId)}`, {
      method: "DELETE",
    });
  }

  // Batches Management
  public async listBatches(examTrack?: ExamTrackCode): Promise<BatchDto[]> {
    const qs = examTrack ? `?examTrack=${encodeURIComponent(examTrack)}` : "";
    return this.request<BatchDto[]>(`/batches${qs}`);
  }

  public async createBatch(input: CreateBatchInput): Promise<BatchDto> {
    return this.request<BatchDto>("/batches", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async deleteBatch(batchId: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(`/batches/${encodeURIComponent(batchId)}`, {
      method: "DELETE",
    });
  }

  public async enrollInBatch(batchId: string): Promise<BatchEnrollmentDto> {
    return this.request<BatchEnrollmentDto>(`/batches/${encodeURIComponent(batchId)}/enroll`, {
      method: "POST",
    });
  }

  // Announcements & Community
  public async listAnnouncements(examTrack?: CommunicationTrackScope): Promise<AnnouncementDto[]> {
    const qs = examTrack ? `?examTrack=${encodeURIComponent(examTrack)}` : "";
    return this.request<AnnouncementDto[]>(`/communication/announcements${qs}`);
  }

  public async createAnnouncement(input: CreateAnnouncementInput): Promise<AnnouncementDto> {
    return this.request<AnnouncementDto>("/communication/announcements", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async deleteAnnouncement(id: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(
      `/communication/announcements/${encodeURIComponent(id)}`,
      { method: "DELETE" },
    );
  }

  public async listCommunityPosts(
    examTrack?: CommunicationTrackScope,
  ): Promise<CommunityPostDto[]> {
    const qs = examTrack ? `?examTrack=${encodeURIComponent(examTrack)}` : "";
    return this.request<CommunityPostDto[]>(`/communication/community/posts${qs}`);
  }

  public async createCommunityPost(input: CreateCommunityPostInput): Promise<CommunityPostDto> {
    return this.request<CommunityPostDto>("/communication/community/posts", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async addCommunityReply(
    postId: string,
    input: CreateCommunityReplyInput,
  ): Promise<CommunityReplyDto> {
    return this.request<CommunityReplyDto>(
      `/communication/community/posts/${encodeURIComponent(postId)}/replies`,
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  }

  public async updateCommunityPostStatus(
    postId: string,
    status: CommunityPostStatus,
  ): Promise<CommunityPostDto> {
    return this.request<CommunityPostDto>(
      `/communication/community/posts/${encodeURIComponent(postId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      },
    );
  }

  public async deleteCommunityPost(postId: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(
      `/communication/community/posts/${encodeURIComponent(postId)}`,
      { method: "DELETE" },
    );
  }

  public async listCalendarEvents(
    examTrack?: CommunicationTrackScope,
  ): Promise<CalendarEventDto[]> {
    const qs = examTrack ? `?examTrack=${encodeURIComponent(examTrack)}` : "";
    return this.request<CalendarEventDto[]>(`/communication/calendar${qs}`);
  }

  public async createCalendarEvent(input: CreateCalendarEventInput): Promise<CalendarEventDto> {
    return this.request<CalendarEventDto>("/communication/calendar", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async deleteCalendarEvent(id: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(`/communication/calendar/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  // Phase 5: Cohort Analytics, AI Study Assistant & Growth (Plans / Checkout / Institutes)
  public async getCohortAnalytics(examTrack: ExamTrackCode): Promise<CohortAnalyticsSummaryDto> {
    return this.request<CohortAnalyticsSummaryDto>(
      `/analytics/cohort?examTrack=${encodeURIComponent(examTrack)}`,
    );
  }

  public async askStudyAssistant(
    input: StudyAssistantAskInput,
  ): Promise<StudyAssistantResponseDto> {
    return this.request<StudyAssistantResponseDto>("/learning/assistant/ask", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async getStudyAssistantHistory(
    examTrack?: ExamTrackCode,
  ): Promise<StudyAssistantResponseDto[]> {
    const qs = examTrack ? `?examTrack=${encodeURIComponent(examTrack)}` : "";
    return this.request<StudyAssistantResponseDto[]>(`/learning/assistant/history${qs}`);
  }

  public async listPlans(audience?: PlanAudience): Promise<SubscriptionPlanDto[]> {
    const qs = audience ? `?audience=${encodeURIComponent(audience)}` : "";
    return this.request<SubscriptionPlanDto[]>(`/growth/plans${qs}`);
  }

  public async getMySubscription(): Promise<SubscriptionDto | null> {
    return this.request<SubscriptionDto | null>("/growth/subscriptions/me");
  }

  public async listMyPayments(): Promise<PaymentTransactionDto[]> {
    return this.request<PaymentTransactionDto[]>("/growth/payments/me");
  }

  public async checkoutPlan(
    input: CreateCheckoutInput,
  ): Promise<{ subscription: SubscriptionDto; payment: PaymentTransactionDto }> {
    return this.request<{ subscription: SubscriptionDto; payment: PaymentTransactionDto }>(
      "/growth/checkout",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  }

  public async listInstitutes(): Promise<InstituteDto[]> {
    return this.request<InstituteDto[]>("/growth/institutes");
  }

  public async onboardInstitute(input: OnboardInstituteInput): Promise<InstituteDto> {
    return this.request<InstituteDto>("/growth/institutes", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async updateInstituteStatus(
    id: string,
    status: "ACTIVE" | "SUSPENDED",
  ): Promise<InstituteDto> {
    return this.request<InstituteDto>(`/growth/institutes/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  }

  public async deleteInstitute(id: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(`/growth/institutes/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  public async deleteCommunityReply(postId: string, replyId: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(
      `/communication/community/posts/${encodeURIComponent(postId)}/replies/${encodeURIComponent(replyId)}`,
      { method: "DELETE" },
    );
  }

  public async listPolls(examTrack?: CommunicationTrackScope): Promise<PollDto[]> {
    const qs = examTrack ? `?examTrack=${encodeURIComponent(examTrack)}` : "";
    return this.request<PollDto[]>(`/communication/polls${qs}`);
  }

  public async createPoll(input: CreatePollInput): Promise<PollDto> {
    return this.request<PollDto>("/communication/polls", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async votePoll(pollId: string, optionId: string): Promise<PollDto> {
    return this.request<PollDto>(`/communication/polls/${encodeURIComponent(pollId)}/vote`, {
      method: "POST",
      body: JSON.stringify({ optionId }),
    });
  }

  public async deletePoll(pollId: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(`/communication/polls/${encodeURIComponent(pollId)}`, {
      method: "DELETE",
    });
  }

  public async createPlan(input: CreatePlanInput): Promise<SubscriptionPlanDto> {
    return this.request<SubscriptionPlanDto>("/growth/plans", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async deletePlan(code: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(`/growth/plans/${encodeURIComponent(code)}`, {
      method: "DELETE",
    });
  }

  public async listCoupons(): Promise<CouponDto[]> {
    return this.request<CouponDto[]>("/growth/coupons");
  }

  public async createCoupon(input: CreateCouponInput): Promise<CouponDto> {
    return this.request<CouponDto>("/growth/coupons", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async validateDiscount(input: ValidateDiscountInput): Promise<DiscountPreviewDto> {
    return this.request<DiscountPreviewDto>("/growth/coupons/validate", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async toggleCouponStatus(id: string, isActive: boolean): Promise<CouponDto> {
    return this.request<CouponDto>(`/growth/coupons/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    });
  }

  public async deleteCoupon(id: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(`/growth/coupons/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  public async listAdminUsers(): Promise<AdminUserDto[]> {
    return this.request<AdminUserDto[]>("/growth/admin/users");
  }

  public async createAdminUser(input: AdminCreateUserInput): Promise<AdminUserDto> {
    return this.request<AdminUserDto>("/growth/admin/users", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async deleteAdminUser(id: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(`/growth/admin/users/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }

  public async approveAdminUser(userId: string): Promise<AdminUserDto> {
    return this.request<AdminUserDto>(
      `/growth/admin/users/${encodeURIComponent(userId)}/approve`,
      { method: "POST" },
    );
  }

  public async updateAdminUserStatus(
    userId: string,
    status: AdminUserDto["status"],
  ): Promise<AdminUserDto> {
    return this.request<AdminUserDto>(
      `/growth/admin/users/${encodeURIComponent(userId)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify({ status }),
      },
    );
  }

  public async issuePasswordResetCode(
    userId: string,
  ): Promise<{ resetCode: string; user: AdminUserDto }> {
    return this.request<{ resetCode: string; user: AdminUserDto }>(
      `/growth/admin/users/${encodeURIComponent(userId)}/reset-code`,
      { method: "POST" },
    );
  }

  public async adminResetUserPassword(
    userId: string,
    newPassword: string,
  ): Promise<AdminUserDto> {
    return this.request<AdminUserDto>(
      `/growth/admin/users/${encodeURIComponent(userId)}/reset-password`,
      {
        method: "POST",
        body: JSON.stringify({ newPassword }),
      },
    );
  }

  public async suspendAdminAccount(
    userId: string,
  ): Promise<{ deletedSelf: boolean; adminRegistrationOpen: boolean }> {
    return this.request<{ deletedSelf: boolean; adminRegistrationOpen: boolean }>(
      `/growth/admin/users/${encodeURIComponent(userId)}/suspend-admin`,
      { method: "POST" },
    );
  }

  public async requestPasswordReset(
    input: ForgotPasswordRequestInput,
  ): Promise<{ requested: true; resetCode: string; user: AdminUserDto }> {
    return this.request<{ requested: true; resetCode: string; user: AdminUserDto }>(
      "/identity/auth/forgot-password",
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  }

  public async completeBackendPasswordReset(
    input: ResetPasswordWithCodeInput,
  ): Promise<{ updated: true; user: AdminUserDto }> {
    return this.request<{ updated: true; user: AdminUserDto }>("/identity/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async loginWithCredentials(input: LoginCredentialsInput): Promise<AuthLoginResponseDto> {
    return this.request<AuthLoginResponseDto>("/identity/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async getAdminSetupStatus(): Promise<{ adminSetupAvailable: boolean }> {
    return this.request<{ adminSetupAvailable: boolean }>("/identity/auth/setup-status");
  }

  public async portalSignup(input: PortalSignupInput): Promise<AuthLoginResponseDto> {
    return this.request<AuthLoginResponseDto>("/identity/auth/signup", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async deleteOwnAccount(input: DeleteOwnAccountInput): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>("/identity/auth/delete-account", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async resetPortalPassword(input: ResetPortalPasswordInput): Promise<{ updated: true }> {
    return this.request<{ updated: true }>("/identity/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async registerManagedUser(input: AdminCreateUserInput): Promise<AdminUserDto> {
    return this.request<AdminUserDto>("/identity/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async listAllPayments(): Promise<PaymentTransactionDto[]> {
    return this.request<PaymentTransactionDto[]>("/growth/admin/payments");
  }

  public async createAdminPayment(input: AdminCreatePaymentInput): Promise<PaymentTransactionDto> {
    return this.request<PaymentTransactionDto>("/growth/admin/payments", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async deleteAdminPayment(id: string): Promise<{ deleted: true }> {
    return this.request<{ deleted: true }>(`/growth/admin/payments/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  }
}

export const apiClient = new ApiClient();

function resolveFallbackMimeType(mimeType?: string | null, fileName = ""): string {
  if (mimeType && mimeType !== "application/octet-stream") {
    return mimeType;
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".mp4")) return "video/mp4";
  if (lower.endsWith(".md")) return "text/markdown";
  if (lower.endsWith(".txt")) return "text/plain";
  return mimeType || "application/pdf";
}

function openResourceBlobDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open("medprep_local_resources", 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains("blobs")) {
          db.createObjectStore("blobs");
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveBlobToIndexedDb(resourceId: string, dataUrl: string): Promise<void> {
  const db = await openResourceBlobDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction("blobs", "readwrite");
      tx.objectStore("blobs").put(dataUrl, resourceId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function readBlobFromIndexedDb(resourceId: string): Promise<string | null> {
  const db = await openResourceBlobDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction("blobs", "readonly");
      const req = tx.objectStore("blobs").get(resourceId);
      req.onsuccess = () => resolve(typeof req.result === "string" ? req.result : null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}
