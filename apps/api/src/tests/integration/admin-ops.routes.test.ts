import { describe, it, expect, beforeEach } from "vitest";
import {
  createResourcesRouter,
  ResourcesService,
  InMemoryResourcesRepository,
} from "../../domains/resources";
import {
  createAssessmentsRouter,
  AssessmentsService,
  InMemoryAssessmentsRepository,
} from "../../domains/assessments";
import {
  createBatchesRouter,
  BatchesService,
  InMemoryBatchesRepository,
} from "../../domains/tenancy";
import {
  createCommunicationRouter,
  CommunicationService,
  InMemoryCommunicationRepository,
} from "../../domains/communication";
import {
  createAIDraftsRouter,
  createQuestionBankRouter,
  InMemoryQuestionAuthoringRepository,
  QuestionAuthoringService,
  AIDraftsService,
  InMemoryAIDraftsRepository,
} from "../../domains/content-bank";
import { MockQuestionProvider } from "../../infrastructure/ai/mock-provider";
import { LocalSignedStorageClient } from "../../infrastructure/storage";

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
  router: ReturnType<typeof createResourcesRouter>,
  path: string,
  method: "get" | "post" | "put" | "patch" | "delete",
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

describe("Admin/Faculty CRUD (Resources, Assessments, Batches), Question Bank Seeds & Community", () => {
  const admin = {
    id: "usr-demo-admin",
    role: "PLATFORM_ADMIN" as const,
    institutionId: "inst-apex-medical",
    email: "admin@medprep.app",
  };
  const faculty = {
    id: "usr-demo-faculty",
    role: "FACULTY" as const,
    institutionId: "inst-apex-medical",
    email: "faculty@apex.medprep.app",
  };
  const student = {
    id: "usr-demo-neet",
    role: "STUDENT" as const,
    institutionId: null,
    email: "neet.aspirant@medprep.app",
  };

  let qRepo: InMemoryQuestionAuthoringRepository;
  let qService: QuestionAuthoringService;

  beforeEach(() => {
    qRepo = new InMemoryQuestionAuthoringRepository();
    qService = new QuestionAuthoringService(qRepo);
  });

  it("seeds substantial questions in All Tracks mode across NEET-UG and IMAT", async () => {
    const all = await qService.listQuestions(faculty);
    const neet = all.filter((q) => q.currentVersion.examTrack === "NEET_UG");
    const imat = all.filter((q) => q.currentVersion.examTrack === "IMAT");
    expect(all.length).toBeGreaterThanOrEqual(8);
    expect(neet.length).toBeGreaterThanOrEqual(4);
    expect(imat.length).toBeGreaterThanOrEqual(4);
  });

  it("allows faculty/admin to create and delete resources, assessments, and batches", async () => {
    const resRouter = createResourcesRouter(
      new ResourcesService(new InMemoryResourcesRepository(), new LocalSignedStorageClient("k")),
    );
    const createResH = getRouteHandler(resRouter, "/", "post");
    const deleteResH = getRouteHandler(resRouter, "/:resourceId", "delete");

    const cRes = createMockResponse();
    await createResH(
      {
        body: {
          title: "Temp Revision Sheet",
          resourceType: "NOTE",
          examVersionId: "ver-neet-2026",
          examTrackCode: "NEET_UG",
          contentScope: "PLATFORM",
          publishImmediately: true,
        },
        user: faculty,
      },
      cRes,
    );
    expect(cRes.statusCode).toBe(201);
    const resId = (cRes.body.data as { id: string }).id;

    const dRes = createMockResponse();
    await deleteResH({ params: { resourceId: resId }, user: faculty }, dRes);
    expect(dRes.statusCode).toBe(200);

    // Assessments delete
    const assmtRouter = createAssessmentsRouter(
      new AssessmentsService(new InMemoryAssessmentsRepository(qRepo), qRepo),
    );
    const deleteAssmtH = getRouteHandler(assmtRouter as never, "/assessments/:id", "delete");
    const dAssmt = createMockResponse();
    await deleteAssmtH({ params: { id: "assmt-neet-bio-01" }, user: faculty }, dAssmt);
    expect(dAssmt.statusCode).toBe(200);

    // Batches: Faculty cannot add or delete (403); Admin can add & delete; Students can list & enroll
    const batchRouter = createBatchesRouter(new BatchesService(new InMemoryBatchesRepository()));
    const listBatchesH = getRouteHandler(batchRouter as never, "/", "get");
    const createBatchH = getRouteHandler(batchRouter as never, "/", "post");
    const deleteBatchH = getRouteHandler(batchRouter as never, "/:batchId", "delete");
    const enrollBatchH = getRouteHandler(batchRouter as never, "/:batchId/enroll", "post");

    const facCreateBatch = createMockResponse();
    await createBatchH(
      {
        body: {
          name: "Faculty Unauthorized Batch",
          examTrack: "IMAT",
          academicCycle: "2026-2027",
          startsOn: "2026-07-01",
          endsOn: "2026-09-15",
          capacity: 50,
        },
        user: faculty,
      },
      facCreateBatch,
    );
    expect(facCreateBatch.statusCode).toBe(403);

    const cBatch = createMockResponse();
    await createBatchH(
      {
        body: {
          name: "IMAT Summer Crash Batch",
          examTrack: "IMAT",
          academicCycle: "2026-2027",
          startsOn: "2026-07-01",
          endsOn: "2026-09-15",
          capacity: 50,
        },
        user: admin,
      },
      cBatch,
    );
    expect(cBatch.statusCode).toBe(201);
    const batchId = (cBatch.body.data as { id: string }).id;

    // Faculty cannot delete batch
    const facDelBatch = createMockResponse();
    await deleteBatchH({ params: { batchId }, user: faculty }, facDelBatch);
    expect(facDelBatch.statusCode).toBe(403);

    // Student views batches and enrolls
    const stuListBefore = createMockResponse();
    await listBatchesH({ query: {}, user: student }, stuListBefore);
    expect(stuListBefore.statusCode).toBe(200);
    const listedBefore = stuListBefore.body.data as Array<{ id: string; isEnrolled?: boolean }>;
    expect(listedBefore.some((b) => b.id === batchId && b.isEnrolled === false)).toBe(true);

    const stuEnroll = createMockResponse();
    await enrollBatchH({ params: { batchId }, user: student }, stuEnroll);
    expect(stuEnroll.statusCode).toBe(201);
    expect(
      (stuEnroll.body.data as { batch: { enrolledCount: number; isEnrolled: boolean } }).batch
        .enrolledCount,
    ).toBe(1);
    expect((stuEnroll.body.data as { batch: { isEnrolled: boolean } }).batch.isEnrolled).toBe(true);

    // Admin can delete batch
    const dBatch = createMockResponse();
    await deleteBatchH({ params: { batchId }, user: admin }, dBatch);
    expect(dBatch.statusCode).toBe(200);
  });

  it("supports announcements and student-to-administration community threads", async () => {
    const commRouter = createCommunicationRouter(
      new CommunicationService(new InMemoryCommunicationRepository()),
    );
    const createAnnH = getRouteHandler(commRouter as never, "/announcements", "post");
    const deleteAnnH = getRouteHandler(commRouter as never, "/announcements/:id", "delete");
    const createPostH = getRouteHandler(commRouter as never, "/community/posts", "post");
    const addReplyH = getRouteHandler(
      commRouter as never,
      "/community/posts/:postId/replies",
      "post",
    );
    const statusH = getRouteHandler(
      commRouter as never,
      "/community/posts/:postId/status",
      "patch",
    );
    const deletePostH = getRouteHandler(commRouter as never, "/community/posts/:postId", "delete");

    // Admin/Faculty posts & deletes announcement
    const aRes = createMockResponse();
    await createAnnH(
      {
        body: {
          title: "Mock Schedule Update",
          body: "NEET Mock #4 starts Sunday at 14:00 IST.",
          examTrack: "NEET_UG",
          priority: "HIGH",
        },
        user: faculty,
      },
      aRes,
    );
    expect(aRes.statusCode).toBe(201);
    const annId = (aRes.body.data as { id: string }).id;

    // Student reaches Administration in Community tab
    const pRes = createMockResponse();
    await createPostH(
      {
        body: {
          title: "Need batch transfer confirmation",
          body: "Please move me to Alpha Morning Batch for NEET-UG 2026.",
          category: "ADMINISTRATION",
          examTrack: "NEET_UG",
        },
        user: student,
      },
      pRes,
    );
    expect(pRes.statusCode).toBe(201);
    const postId = (pRes.body.data as { id: string }).id;

    // Faculty/Admin replies and marks resolved
    const rRes = createMockResponse();
    await addReplyH(
      {
        params: { postId },
        body: { body: "Transfer approved and updated." },
        user: faculty,
      },
      rRes,
    );
    expect(rRes.statusCode).toBe(201);

    const sRes = createMockResponse();
    await statusH({ params: { postId }, body: { status: "RESOLVED" }, user: faculty }, sRes);
    expect(sRes.statusCode).toBe(200);
    expect((sRes.body.data as { status: string }).status).toBe("RESOLVED");

    // Faculty cannot delete announcements or community posts (403); Admin can delete both
    const facDelAnn = createMockResponse();
    await deleteAnnH({ params: { id: annId }, user: faculty }, facDelAnn);
    expect(facDelAnn.statusCode).toBe(403);

    const facDelPost = createMockResponse();
    await deletePostH({ params: { postId }, user: faculty }, facDelPost);
    expect(facDelPost.statusCode).toBe(403);

    const adminDelAnn = createMockResponse();
    await deleteAnnH({ params: { id: annId }, user: admin }, adminDelAnn);
    expect(adminDelAnn.statusCode).toBe(200);

    const adminDelPost = createMockResponse();
    await deletePostH({ params: { postId }, user: admin }, adminDelPost);
    expect(adminDelPost.statusCode).toBe(200);
  });

  it("allows faculty/admin to add up to 50 questions at once and choose publish count in Question Bank, Manual Editor, and AI Review Queue", async () => {
    const qRouter = createQuestionBankRouter(qService);
    const bulkCreateH = getRouteHandler(qRouter as never, "/questions/bulk", "post");
    const bulkReviewH = getRouteHandler(qRouter as never, "/question-versions/bulk-review", "post");

    const sample50 = Array.from({ length: 50 }, (_, idx) => ({
      examTrack: "NEET_UG" as const,
      examVersionId: "ver-neet-2026",
      sectionCode: "NEET_BIOLOGY",
      questionType: "SINGLE_SELECT_MCQ" as const,
      questionText: `NEET Biology Bulk Question #${idx + 1}: Which organelle synthesizes ATP via oxidative phosphorylation?`,
      difficulty: "MEDIUM" as const,
      options: [
        { optionKey: "A" as const, optionText: `Mitochondrion (${idx + 1})` },
        { optionKey: "B" as const, optionText: `Peroxisome (${idx + 1})` },
        { optionKey: "C" as const, optionText: `Golgi apparatus (${idx + 1})` },
        { optionKey: "D" as const, optionText: `Centrosome (${idx + 1})` },
      ],
      correctOptionKey: "A" as const,
      explanation: `Oxidative phosphorylation occurs across the inner mitochondrial membrane cristae (#${idx + 1}).`,
      contentScope: "INSTITUTION" as const,
    }));

    const bulkRes = createMockResponse();
    await bulkCreateH(
      {
        body: {
          questions: sample50,
          publishCount: 30,
        },
        user: faculty,
      },
      bulkRes,
    );
    expect(bulkRes.statusCode).toBe(201);
    const data = bulkRes.body.data as {
      createdCount: number;
      publishedCount: number;
      draftCount: number;
      items: Array<{ currentVersion: { id: string; reviewStatus: string } }>;
    };
    expect(data.createdCount).toBe(50);
    expect(data.publishedCount).toBe(30);
    expect(data.draftCount).toBe(20);

    // Publish 10 of the remaining 20 draft versions from Question Bank bulk review
    const remainingDraftVersionIds = data.items
      .filter((item) => item.currentVersion.reviewStatus === "DRAFT")
      .slice(0, 10)
      .map((item) => item.currentVersion.id);

    const reviewRes = createMockResponse();
    await bulkReviewH(
      {
        body: {
          versionIds: remainingDraftVersionIds,
          decision: "PUBLISH",
        },
        user: admin,
      },
      reviewRes,
    );
    expect(reviewRes.statusCode).toBe(200);
    expect((reviewRes.body.data as Array<{ reviewStatus: string }>).length).toBe(10);

    // AI Review Queue: generate 50 drafts at once & approve/publish 20 selected drafts
    const aiRepo = new InMemoryAIDraftsRepository();
    const aiService = new AIDraftsService(aiRepo, new MockQuestionProvider());
    const aiRouter = createAIDraftsRouter(aiService, aiRepo, new MockQuestionProvider(), {
      enableRateLimit: false,
    });
    const genHandler = getRouteHandler(aiRouter as never, "/generate", "post");
    const bulkDecideHandler = getRouteHandler(aiRouter as never, "/reviews/bulk-decide", "post");

    const aiGenRes = createMockResponse();
    await genHandler(
      {
        body: {
          examCode: "NEET_UG",
          examVersionId: "ver-neet-2026",
          sectionId: "NEET_BIOLOGY",
          syllabusNodeId: "neet-biology-u3",
          subject: "Biology",
          topic: "Cell Structure",
          difficulty: "MEDIUM",
          count: 50,
          languageCode: "en",
        },
        headers: {
          "x-user-id": faculty.id,
          "x-user-role": faculty.role,
          "x-institution-id": faculty.institutionId,
        },
        user: faculty,
      },
      aiGenRes,
      (err: unknown) => {
        if (err) throw err;
      },
    );
    expect(aiGenRes.statusCode).toBe(202);
    const aiData = aiGenRes.body.data as {
      count: number;
      drafts: Array<{ reviewId: string }>;
    };
    expect(aiData.count).toBe(50);

    const aiBulkRes = createMockResponse();
    await bulkDecideHandler(
      {
        body: {
          reviewIds: aiData.drafts.slice(0, 20).map((d) => d.reviewId),
          decision: "APPROVE",
          publishApproved: true,
        },
        headers: {
          "x-user-id": admin.id,
          "x-user-role": admin.role,
          "x-institution-id": admin.institutionId,
        },
        user: admin,
      },
      aiBulkRes,
      (err: unknown) => {
        if (err) throw err;
      },
    );
    expect(aiBulkRes.statusCode).toBe(200);
    expect((aiBulkRes.body.data as { processed: number; publishedCount: number }).processed).toBe(
      20,
    );
    expect(
      (aiBulkRes.body.data as { processed: number; publishedCount: number }).publishedCount,
    ).toBe(20);
  });
});
