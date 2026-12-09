import { describe, it, expect, beforeEach } from "vitest";
import { InMemoryQuestionAuthoringRepository } from "../../content-bank/question-authoring.repository";
import { QuestionAuthoringService } from "../../content-bank/question-authoring.service";
import { InMemoryAssessmentsRepository } from "../../assessments/assessments.repository";
import {
  AssessmentsService,
  AssessmentForbiddenError,
} from "../../assessments/assessments.service";
import { AnalyticsService } from "../analytics.service";
import { createAnalyticsRouter } from "../analytics.routes";
import { AuthenticatedUser } from "../../../middleware/authenticate";

function createMockResponse() {
  const res: Record<string, unknown> = { statusCode: 200, body: null };
  res.status = (code: number) => {
    res.statusCode = code;
    return res;
  };
  res.json = (data: unknown) => {
    res.body = data;
    return res;
  };
  return res as {
    statusCode: number;
    body: Record<string, unknown>;
    status: (c: number) => unknown;
    json: (d: unknown) => unknown;
  };
}

function getRouteHandler(
  router: ReturnType<typeof createAnalyticsRouter>,
  path: string,
  method: "get" | "post",
) {
  const layer = (
    router as unknown as {
      stack: Array<{
        route?: {
          path: string;
          methods: Record<string, boolean>;
          stack: Array<{ handle: Function }>;
        };
      }>;
    }
  ).stack.find((l) => l.route?.path === path && l.route?.methods?.[method]);
  if (!layer || !layer.route) {
    throw new Error(`Route not found: ${method.toUpperCase()} ${path}`);
  }
  return layer.route.stack[layer.route.stack.length - 1].handle;
}

describe("AnalyticsService — Question Bank -> Assessment -> Attempt -> Analytics Flow", () => {
  let questionRepo: InMemoryQuestionAuthoringRepository;
  let questionService: QuestionAuthoringService;
  let assessmentsRepo: InMemoryAssessmentsRepository;
  let assessmentsService: AssessmentsService;
  let analyticsService: AnalyticsService;

  const facultyUser: AuthenticatedUser = {
    id: "usr-fac-analytics",
    role: "FACULTY",
    institutionId: "inst-apex-medical",
    email: "faculty@apex.medprep.app",
  };

  const studentUser: AuthenticatedUser = {
    id: "usr-stu-analytics",
    role: "STUDENT",
    institutionId: "inst-apex-medical",
    email: "student@medprep.app",
  };

  const peerStudent: AuthenticatedUser = {
    id: "usr-stu-peer",
    role: "STUDENT",
    institutionId: null,
    email: "peer@medprep.app",
  };

  beforeEach(() => {
    questionRepo = new InMemoryQuestionAuthoringRepository();
    questionService = new QuestionAuthoringService(questionRepo);
    assessmentsRepo = new InMemoryAssessmentsRepository(questionRepo);
    assessmentsService = new AssessmentsService(assessmentsRepo, questionRepo);
    analyticsService = new AnalyticsService(assessmentsRepo);
  });

  it("flows uploaded Question Bank questions into Assessments, scores attempt, and builds real Analytics & Revision Intelligence", async () => {
    // Empty state initially: 0 attempts, no fake metrics
    const initialReport = await analyticsService.getOverview(studentUser.id, "NEET_UG");
    expect(initialReport.totalAttempts).toBe(0);
    expect(initialReport.sectionBreakdown).toHaveLength(0);
    expect(initialReport.revisionIntelligence).toHaveLength(0);

    // 1. Faculty creates 2 NEET-UG questions in Question Bank and publishes them
    const q1 = await questionService.createQuestion(facultyUser, {
      examTrack: "NEET_UG",
      examVersionId: "ver-neet-2026",
      sectionCode: "NEET_CHEMISTRY",
      syllabusNodeId: "neet-chem-thermo",
      syllabusNodeTitle: "Chemical Thermodynamics",
      questionType: "SINGLE_SELECT_MCQ",
      questionText: "For an isothermal reversible expansion of an ideal gas, ΔU equals:",
      difficulty: "MEDIUM",
      options: [
        { optionKey: "A", optionText: "Zero" },
        { optionKey: "B", optionText: "nRT ln(V2/V1)" },
        { optionKey: "C", optionText: "-nRT ln(V2/V1)" },
        { optionKey: "D", optionText: "nCvΔT" },
      ],
      correctOptionKey: "A",
      explanation:
        "Internal energy of an ideal gas depends solely on temperature; ΔT = 0 -> ΔU = 0.",
      contentScope: "INSTITUTION",
    });

    const q2 = await questionService.createQuestion(facultyUser, {
      examTrack: "NEET_UG",
      examVersionId: "ver-neet-2026",
      sectionCode: "NEET_BIOLOGY",
      syllabusNodeId: "neet-bio-genetics",
      syllabusNodeTitle: "Molecular Basis of Inheritance",
      questionType: "SINGLE_SELECT_MCQ",
      questionText: "Which enzyme synthesizes RNA primers during lagging strand replication?",
      difficulty: "EASY",
      options: [
        { optionKey: "A", optionText: "DNA ligase" },
        { optionKey: "B", optionText: "DNA primase" },
        { optionKey: "C", optionText: "Helicase" },
        { optionKey: "D", optionText: "Topoisomerase" },
      ],
      correctOptionKey: "B",
      explanation: "DNA primase synthesizes short RNA primers required by DNA polymerase III.",
      contentScope: "INSTITUTION",
    });

    await questionService.reviewQuestionVersion(facultyUser, q1.currentVersion.id, {
      decision: "PUBLISH",
    });
    await questionService.reviewQuestionVersion(facultyUser, q2.currentVersion.id, {
      decision: "PUBLISH",
    });

    // 2. Live Question Bank practice set appears automatically in Assessments catalog
    const availableNeet = await assessmentsService.listAssessments("NEET_UG");
    expect(availableNeet.some((a) => a.id === "assmt-qbank-neet_ug")).toBe(true);

    // 3. Student cannot create custom assessments; Faculty can
    await expect(
      assessmentsService.createAssessmentFromQuestionBank(studentUser, {
        title: "Unauthorized Student Test",
        examTrack: "NEET_UG",
        examYear: 2026,
        assessmentType: "TOPIC_PRACTICE",
        durationMinutes: 15,
        questionVersionIds: [q1.currentVersion.id],
      }),
    ).rejects.toThrow(AssessmentForbiddenError);

    const customAssmt = await assessmentsService.createAssessmentFromQuestionBank(facultyUser, {
      title: "Faculty Custom NEET Drill",
      examTrack: "NEET_UG",
      examYear: 2026,
      assessmentType: "TOPIC_PRACTICE",
      durationMinutes: 15,
      questionVersionIds: [q1.currentVersion.id, q2.currentVersion.id],
    });
    expect(customAssmt.questionCount).toBe(2);
    expect(customAssmt.maxMarks).toBe(8);

    // 4. Student starts custom assessment, answers Q1 correctly (+4) and Q2 incorrectly (-1)
    const attempt = await assessmentsService.startAttempt(studentUser.id, customAssmt.id);
    const q1CorrectOpt = q1.currentVersion.options.find((o) => o.optionKey === "A")!.id;
    const q2WrongOpt = q2.currentVersion.options.find((o) => o.optionKey === "A")!.id;

    await assessmentsService.autosaveAnswer(studentUser.id, attempt.attemptId, {
      questionVersionId: q1.currentVersion.id,
      selectedOptionIds: [q1CorrectOpt],
      isMarkedForReview: false,
    });
    await assessmentsService.autosaveAnswer(studentUser.id, attempt.attemptId, {
      questionVersionId: q2.currentVersion.id,
      selectedOptionIds: [q2WrongOpt],
      isMarkedForReview: false,
    });

    const result = await assessmentsService.submitAttempt(studentUser.id, attempt.attemptId);
    expect(result.rawScore).toBe(3); // +4 - 1

    // Peer student takes the same test and scores 8/8 (100%)
    const peerAttempt = await assessmentsService.startAttempt(peerStudent.id, customAssmt.id);
    const q2CorrectOpt = q2.currentVersion.options.find((o) => o.optionKey === "B")!.id;
    await assessmentsService.autosaveAnswer(peerStudent.id, peerAttempt.attemptId, {
      questionVersionId: q1.currentVersion.id,
      selectedOptionIds: [q1CorrectOpt],
      isMarkedForReview: false,
    });
    await assessmentsService.autosaveAnswer(peerStudent.id, peerAttempt.attemptId, {
      questionVersionId: q2.currentVersion.id,
      selectedOptionIds: [q2CorrectOpt],
      isMarkedForReview: false,
    });
    await assessmentsService.submitAttempt(peerStudent.id, peerAttempt.attemptId);

    // 5. Analytics Report reflects real student metrics & peer cohort benchmark
    const report = await analyticsService.getOverview(studentUser.id, "NEET_UG");
    expect(report.totalAttempts).toBe(1);
    expect(report.totalCorrect).toBe(1);
    expect(report.totalIncorrect).toBe(1);
    expect(report.overallAccuracyPercentage).toBe(50);
    expect(report.benchmark.maxScaleScore).toBe(720);
    expect(report.benchmark.cohortAveragePercentage).toBe(100);
    expect(report.benchmark.cohortAttemptCount).toBe(1);

    const chemSection = report.sectionBreakdown.find((s) => s.sectionCode === "NEET_CHEMISTRY");
    const bioSection = report.sectionBreakdown.find((s) => s.sectionCode === "NEET_BIOLOGY");
    expect(chemSection?.accuracyPercentage).toBe(100);
    expect(chemSection?.masteryLevel).toBe("STRONG");
    expect(bioSection?.accuracyPercentage).toBe(0);
    expect(bioSection?.masteryLevel).toBe("NEEDS_FOCUS");

    // Weak topic appears at top with HIGH priority
    expect(report.revisionIntelligence[0].topicTitle).toBe("Molecular Basis of Inheritance");
    expect(report.revisionIntelligence[0].priority).toBe("HIGH");

    // IMAT track remains strictly isolated (0 attempts)
    const imatReport = await analyticsService.getOverview(studentUser.id, "IMAT");
    expect(imatReport.totalAttempts).toBe(0);
  });

  it("serves GET /overview, /radar, and /revisions through AnalyticsRouter", async () => {
    const attempt = await assessmentsService.startAttempt(studentUser.id, "assmt-imat-sim-01");
    await assessmentsService.autosaveAnswer(studentUser.id, attempt.attemptId, {
      questionVersionId: "qv-imat-1",
      selectedOptionIds: ["q-im-1-b"],
      isMarkedForReview: false,
    });
    await assessmentsService.submitAttempt(studentUser.id, attempt.attemptId);

    const router = createAnalyticsRouter(analyticsService);
    const overviewHandler = getRouteHandler(router, "/overview", "get");
    const radarHandler = getRouteHandler(router, "/radar", "get");
    const revisionsHandler = getRouteHandler(router, "/revisions", "get");

    const overviewRes = createMockResponse();
    await overviewHandler({ query: { examTrack: "IMAT" }, user: studentUser }, overviewRes);
    expect(overviewRes.statusCode).toBe(200);
    const data = overviewRes.body.data as {
      totalAttempts: number;
      benchmark: { maxScaleScore: number };
    };
    expect(data.totalAttempts).toBe(1);
    expect(data.benchmark.maxScaleScore).toBe(90);

    const radarRes = createMockResponse();
    await radarHandler({ query: { examTrack: "IMAT" }, user: studentUser }, radarRes);
    expect(radarRes.statusCode).toBe(200);
    expect(
      (radarRes.body.data as { sectionBreakdown: unknown[] }).sectionBreakdown.length,
    ).toBeGreaterThan(0);

    const revRes = createMockResponse();
    await revisionsHandler({ query: { examTrack: "IMAT" }, user: studentUser }, revRes);
    expect(revRes.statusCode).toBe(200);
    expect(
      (revRes.body.data as { revisionIntelligence: unknown[] }).revisionIntelligence.length,
    ).toBeGreaterThan(0);
  });
});
