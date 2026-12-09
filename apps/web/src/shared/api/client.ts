import type {
  CurrentUserDto,
  ExamAccessDto,
  SelectExamTrackInput,
  SwitchExamYearInput,
  UpdateProfileInput,
  ApiResponse,
  ExamTrackCode,
  TopicProgressDto,
  ProgressStatus,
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
  CreateQuestionVersionInput,
  QuestionContainerDto,
  QuestionVersionDto,
  QuestionVersionReviewInput,
  AIDraftGenerateInput,
  AIDraftReviewItemDto,
  ReviewDecisionInput,
  StudentAnalyticsReportDto,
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

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

export type TrackSelectionChoice = ExamTrackCode | "BOTH";
export type ClientUserRole = "STUDENT" | "FACULTY" | "INSTITUTE_ADMIN" | "PLATFORM_ADMIN";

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
      headers["x-user-id"] = this.token;
      headers["x-user-role"] = this.role;
      if (this.role === "FACULTY" || this.role === "INSTITUTE_ADMIN") {
        headers["x-institution-id"] = "inst-apex-medical";
      }
    }

    const url = `${API_BASE_URL}${endpoint}`;
    try {
      const res = await fetch(url, { ...options, headers });
      const data: ApiResponse<T> = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || `Request failed with status ${res.status}`);
      }

      return data.data as T;
    } catch (err: unknown) {
      if (err instanceof TypeError) {
        console.warn(`[ApiClient] Failed to connect to ${url}. Using local fallback.`);
        return this.handleFallback<T>(endpoint, options);
      }
      throw err;
    }
  }

  private getStoredUser(): CurrentUserDto {
    const isFaculty = this.token === "usr-demo-faculty" || this.role === "FACULTY";
    const isAdmin =
      this.token === "usr-demo-admin" ||
      this.role === "INSTITUTE_ADMIN" ||
      this.role === "PLATFORM_ADMIN";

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

    if (
      endpoint.startsWith("/learning/progress") &&
      (!options.method || options.method === "GET")
    ) {
      return Object.values(storedProgress) as T;
    }

    if (endpoint.startsWith("/learning/progress/") && options.method === "PUT") {
      const nodeId = decodeURIComponent(endpoint.replace("/learning/progress/", ""));
      const body = JSON.parse(options.body as string) as { status: ProgressStatus };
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
      return updated as T;
    }

    // Resources fallbacks
    if (endpoint.startsWith("/resources")) {
      const customKey = "medprep_uploaded_resources";
      const uploadedResources: ResourceMetadataDto[] = JSON.parse(
        localStorage.getItem(customKey) || "[]",
      );
      const allResources = [...uploadedResources, ...FALLBACK_RESOURCES];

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

    // Assessments & Question Bank sync fallbacks
    const getCombinedAssessments = (): FallbackAssessment[] => {
      const customAssessments: FallbackAssessment[] = JSON.parse(
        localStorage.getItem("medprep_custom_assessments") || "[]",
      );
      const qBankStored: QuestionContainerDto[] = JSON.parse(
        localStorage.getItem("medprep_fallback_questions") ||
          JSON.stringify(SEED_QUESTIONS_FALLBACK),
      );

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

      return [...customAssessments, ...qbankSets, ...FALLBACK_ASSESSMENTS];
    };

    if (endpoint.startsWith("/assessments")) {
      const [pathOnly, queryStr] = endpoint.split("?");

      if (pathOnly === "/assessments" && options.method === "POST") {
        if (this.role === "STUDENT") {
          throw new Error("Access denied: Students cannot create assessments.");
        }
        const body = JSON.parse(options.body as string) as CreateAssessmentInput;
        const qBankStored: QuestionContainerDto[] = JSON.parse(
          localStorage.getItem("medprep_fallback_questions") ||
            JSON.stringify(SEED_QUESTIONS_FALLBACK),
        );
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
          attempt: AssessmentAttemptDto;
          answers: Record<string, string[]>;
          result?: AssessmentResultDto;
        }
      > = JSON.parse(localStorage.getItem(attemptsKey) || "{}");

      if (endpoint === "/attempts" && options.method === "POST") {
        const body = JSON.parse(options.body as string) as { assessmentId: string };
        const found = getCombinedAssessments().find((a) => a.id === body.assessmentId);
        if (!found) throw new Error(`Assessment not found: ${body.assessmentId}`);

        const nowMs = Date.now();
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
        storedAttempts[attemptId] = { profileId: storedUser.id, attempt, answers: {} };
        localStorage.setItem(attemptsKey, JSON.stringify(storedAttempts));
        return attempt as T;
      }

      if (endpoint.endsWith("/answers") && options.method === "PUT") {
        const attemptId = endpoint.replace("/attempts/", "").replace("/answers", "");
        const body = JSON.parse(options.body as string) as AutosaveAnswerBodyInput;
        const entry = storedAttempts[attemptId];
        if (!entry) throw new Error(`Attempt not found: ${attemptId}`);
        entry.answers[body.questionVersionId] = body.selectedOptionIds;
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
      const stored: QuestionContainerDto[] = JSON.parse(
        localStorage.getItem(qKey) || JSON.stringify(SEED_QUESTIONS_FALLBACK),
      );
      const [pathOnly, queryStr] = endpoint.split("?");

      if (pathOnly === "/questions" && (!options.method || options.method === "GET")) {
        const params = new URLSearchParams(queryStr || "");
        const track = params.get("examTrack");
        const filtered = track
          ? stored.filter((q) => q.currentVersion.examTrack === track)
          : stored;
        return filtered as T;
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
          return { success: true, reviewId: revId, status: reviews[idx].reviewStatus } as T;
        }
        throw new Error(`Review not found: ${revId}`);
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

  public async updateTopicProgress(
    syllabusNodeId: string,
    status: ProgressStatus,
  ): Promise<TopicProgressDto> {
    return this.request<TopicProgressDto>(
      `/learning/progress/${encodeURIComponent(syllabusNodeId)}`,
      {
        method: "PUT",
        body: JSON.stringify({ status }),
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

  // Phase 3 Analytics & Revision Intelligence
  public async getAnalyticsOverview(examTrack: ExamTrackCode): Promise<StudentAnalyticsReportDto> {
    return this.request<StudentAnalyticsReportDto>(
      `/analytics/overview?examTrack=${encodeURIComponent(examTrack)}`,
    );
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
