import { describe, it, expect, beforeEach } from "vitest";
import {
  createQuestionBankRouter,
  QuestionAuthoringService,
  InMemoryQuestionAuthoringRepository,
  createAIDraftsRouter,
  AIDraftsService,
  InMemoryAIDraftsRepository,
} from "../../domains/content-bank";
import { MockQuestionProvider } from "../../infrastructure/ai/mock-provider";
import { requireRoles } from "../../middleware/require-permission";

function createMockResponse() {
  const res: Record<string, unknown> = {
    statusCode: 200,
    body: null,
  };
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
  router: ReturnType<typeof createQuestionBankRouter>,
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

describe("Phase 3 Routes Integration & Security Verification", () => {
  let questionRouter: ReturnType<typeof createQuestionBankRouter>;
  let aiDraftsRouter: ReturnType<typeof createAIDraftsRouter>;

  beforeEach(() => {
    const qService = new QuestionAuthoringService(new InMemoryQuestionAuthoringRepository());
    questionRouter = createQuestionBankRouter(qService);

    const aiRepo = new InMemoryAIDraftsRepository();
    const provider = new MockQuestionProvider();
    const aiService = new AIDraftsService(aiRepo, provider);
    aiDraftsRouter = createAIDraftsRouter(aiService, aiRepo, provider);
  });

  it("blocks STUDENT role from querying confidential question bank (/questions -> HTTP 403)", () => {
    const mw = requireRoles(["FACULTY", "ACADEMIC_REVIEWER", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"]);
    const res = createMockResponse();
    let nextCalled = false;

    mw(
      { user: { id: "usr-stu-01", role: "STUDENT", institutionId: null }, headers: {} } as never,
      res as never,
      () => {
        nextCalled = true;
      },
    );

    expect(nextCalled).toBe(false);
    expect(res.statusCode).toBe(403);
  });

  it("blocks STUDENT role calling POST /content-bank/ai-drafts/generate with HTTP 403 Forbidden", async () => {
    const generateHandler = getRouteHandler(aiDraftsRouter as never, "/generate", "post");
    const res = createMockResponse();

    await generateHandler(
      {
        body: {
          examCode: "NEET_UG",
          examVersionId: "ver-neet-2026",
          sectionId: "sec-bio",
          syllabusNodeId: "node-bio",
          subject: "Biology",
          topic: "Genetics",
          difficulty: "MEDIUM",
          count: 2,
        },
        headers: {
          "x-user-id": "usr-stu-01",
          "x-user-role": "STUDENT",
        },
      },
      res,
      (err: unknown) => {
        throw err;
      },
    );

    expect(res.statusCode).toBe(403);
    expect((res.body.error as { code: string }).code).toBe("FORBIDDEN_ACCESS");
  });

  it("completes manual question creation -> immutable v2 revision -> faculty review publish", async () => {
    const createHandler = getRouteHandler(questionRouter, "/questions", "post");
    const addVersionHandler = getRouteHandler(
      questionRouter,
      "/questions/:questionId/versions",
      "post",
    );
    const reviewHandler = getRouteHandler(
      questionRouter,
      "/question-versions/:versionId/review",
      "post",
    );

    const facultyUser = {
      id: "usr-fac-01",
      role: "FACULTY",
      institutionId: "inst-apex-medical",
    };

    const createRes = createMockResponse();
    await createHandler(
      {
        body: {
          examTrack: "NEET_UG",
          examVersionId: "ver-neet-2026",
          sectionCode: "NEET_BIOLOGY",
          questionType: "SINGLE_SELECT_MCQ",
          questionText: "Which enzyme catalyzes peptide bond formation during translation?",
          difficulty: "MEDIUM",
          options: [
            { optionKey: "A", optionText: "Peptidyl transferase" },
            { optionKey: "B", optionText: "DNA helicase" },
            { optionKey: "C", optionText: "RNA primase" },
            { optionKey: "D", optionText: "Topoisomerase" },
          ],
          correctOptionKey: "A",
          explanation:
            "Peptidyl transferase ribozyme activity (23S rRNA in prokaryotes) catalyzes peptide bond synthesis.",
          contentScope: "INSTITUTION",
        },
        user: facultyUser,
      },
      createRes,
    );

    expect(createRes.statusCode).toBe(201);
    const createdContainer = createRes.body.data as { id: string; versionsCount: number };
    expect(createdContainer.versionsCount).toBe(1);

    const v2Res = createMockResponse();
    await addVersionHandler(
      {
        params: { questionId: createdContainer.id },
        body: {
          examTrack: "NEET_UG",
          examVersionId: "ver-neet-2026",
          sectionCode: "NEET_BIOLOGY",
          questionType: "SINGLE_SELECT_MCQ",
          questionText:
            "Which catalytic RNA ribozyme forms peptide bonds on the 50S ribosomal subunit?",
          difficulty: "HARD",
          options: [
            { optionKey: "A", optionText: "23S rRNA peptidyl transferase" },
            { optionKey: "B", optionText: "16S rRNA decoding site" },
            { optionKey: "C", optionText: "Aminoacyl-tRNA synthetase" },
            { optionKey: "D", optionText: "EF-Tu elongation factor" },
          ],
          correctOptionKey: "A",
          explanation:
            "The 23S rRNA in the large ribosomal subunit acts as a peptidyl transferase ribozyme.",
          contentScope: "INSTITUTION",
        },
        user: facultyUser,
      },
      v2Res,
    );

    expect(v2Res.statusCode).toBe(201);
    const v2Data = v2Res.body.data as { id: string; versionNumber: number; reviewStatus: string };
    expect(v2Data.versionNumber).toBe(2);
    expect(v2Data.reviewStatus).toBe("DRAFT");

    const pubRes = createMockResponse();
    await reviewHandler(
      {
        params: { versionId: v2Data.id },
        body: { decision: "PUBLISH", comments: "Verified against NCERT." },
        user: facultyUser,
      },
      pubRes,
    );

    expect(pubRes.statusCode).toBe(200);
    expect((pubRes.body.data as { reviewStatus: string }).reviewStatus).toBe("PUBLISHED");
  });

  it("executes AI draft state machine: DRAFT -> EDITED / APPROVED / REJECTED", async () => {
    const generateHandler = getRouteHandler(aiDraftsRouter as never, "/generate", "post");
    const pendingHandler = getRouteHandler(aiDraftsRouter as never, "/reviews/pending", "get");
    const decideHandler = getRouteHandler(
      aiDraftsRouter as never,
      "/reviews/:reviewId/decide",
      "post",
    );

    const facultyHeaders = {
      "x-user-id": "usr-fac-01",
      "x-user-role": "FACULTY",
      "x-institution-id": "inst-apex",
    };

    const genRes = createMockResponse();
    await generateHandler(
      {
        body: {
          examCode: "IMAT",
          examVersionId: "ver-imat-2026",
          sectionId: "IMAT_BIO",
          syllabusNodeId: "imat-biology",
          subject: "Biology",
          topic: "Bioenergetics",
          difficulty: "MEDIUM",
          count: 2,
        },
        headers: facultyHeaders,
      },
      genRes,
      (err: unknown) => {
        throw err;
      },
    );

    expect(genRes.statusCode).toBe(202);
    const drafts = (
      genRes.body.data as {
        drafts: Array<{ questionId: string; versionId: string; reviewId: string }>;
      }
    ).drafts;
    expect(drafts).toHaveLength(2);
    expect(drafts[0].reviewId).toBeTruthy();

    const pendingRes = createMockResponse();
    await pendingHandler(
      {
        headers: facultyHeaders,
      },
      pendingRes,
      (err: unknown) => {
        throw err;
      },
    );
    expect(pendingRes.statusCode).toBe(200);
    const pendingList = pendingRes.body.data as Array<{ id: string; review_status: string }>;
    const firstPending = pendingList.find((r) => r.id === drafts[0].reviewId);
    expect(firstPending?.review_status).toBe("PENDING");

    // Approve with edits on draft 1
    const editRes = createMockResponse();
    await decideHandler(
      {
        params: { reviewId: drafts[0].reviewId },
        body: {
          decision: "APPROVE",
          edits: { questionText: "Refined IMAT Bioenergetics mechanism question text." },
        },
        headers: facultyHeaders,
      },
      editRes,
      (err: unknown) => {
        throw err;
      },
    );
    expect(editRes.statusCode).toBe(200);
    expect((editRes.body.data as { status: string }).status).toBe("EDITED");

    // Reject draft 2
    const rejRes = createMockResponse();
    await decideHandler(
      {
        params: { reviewId: drafts[1].reviewId },
        body: { decision: "REJECT", comments: "Redundant distractor." },
        headers: facultyHeaders,
      },
      rejRes,
      (err: unknown) => {
        throw err;
      },
    );
    expect(rejRes.statusCode).toBe(200);
    expect((rejRes.body.data as { status: string }).status).toBe("REJECTED");
  });
});
