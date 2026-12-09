import { describe, it, expect, beforeEach } from "vitest";
import {
  createAcademicsRouter,
  AcademicsService,
  InMemoryAcademicsRepository,
} from "../../domains/academics";
import {
  createLearningRouter,
  StudentProgressService,
  InMemoryStudentProgressRepository,
} from "../../domains/learning";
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
import { LocalSignedStorageClient } from "../../infrastructure/storage";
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
  router: ReturnType<typeof createAcademicsRouter>,
  path: string,
  method: "get" | "post" | "put" | "patch",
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

describe("Phase 2 Routes Integration & Security Verification", () => {
  let academicsRouter: ReturnType<typeof createAcademicsRouter>;
  let learningRouter: ReturnType<typeof createLearningRouter>;
  let resourcesRouter: ReturnType<typeof createResourcesRouter>;
  let assessmentsRouter: ReturnType<typeof createAssessmentsRouter>;
  let storageClient: LocalSignedStorageClient;

  beforeEach(() => {
    const academicsService = new AcademicsService(new InMemoryAcademicsRepository());
    academicsRouter = createAcademicsRouter(academicsService);

    const learningService = new StudentProgressService(new InMemoryStudentProgressRepository());
    learningRouter = createLearningRouter(learningService);

    storageClient = new LocalSignedStorageClient("integration-test-secret");
    const resourcesService = new ResourcesService(new InMemoryResourcesRepository(), storageClient);
    resourcesRouter = createResourcesRouter(resourcesService);

    const assessmentsService = new AssessmentsService(new InMemoryAssessmentsRepository());
    assessmentsRouter = createAssessmentsRouter(assessmentsService);
  });

  it("GET /exam-versions/:versionId/curriculum returns full NEET & IMAT trees", async () => {
    const handler = getRouteHandler(academicsRouter, "/exam-versions/:versionId/curriculum", "get");

    const neetRes = createMockResponse();
    await handler(
      { params: { versionId: "ver-neet-2026" }, user: { id: "u1", role: "STUDENT" } },
      neetRes,
    );
    expect(neetRes.statusCode).toBe(200);
    expect((neetRes.body.data as { examTrackCode: string }).examTrackCode).toBe("NEET_UG");

    const imatRes = createMockResponse();
    await handler(
      { params: { versionId: "ver-imat-2026" }, user: { id: "u1", role: "STUDENT" } },
      imatRes,
    );
    expect(imatRes.statusCode).toBe(200);
    expect((imatRes.body.data as { examTrackCode: string }).examTrackCode).toBe("IMAT");
  });

  it("PUT & GET /learning/progress persists topic completion per student", async () => {
    const putHandler = getRouteHandler(learningRouter, "/progress/:syllabusNodeId", "put");
    const getHandler = getRouteHandler(learningRouter, "/progress", "get");

    const putRes = createMockResponse();
    await putHandler(
      {
        params: { syllabusNodeId: "neet-biology-u1-t1" },
        body: { status: "COMPLETED" },
        user: { id: "usr-stu-01", role: "STUDENT", institutionId: null },
      },
      putRes,
    );
    expect(putRes.statusCode).toBe(200);
    expect((putRes.body.data as { status: string }).status).toBe("COMPLETED");

    const getRes = createMockResponse();
    await getHandler(
      {
        query: {},
        user: { id: "usr-stu-01", role: "STUDENT", institutionId: null },
      },
      getRes,
    );
    expect(getRes.statusCode).toBe(200);
    expect(getRes.body.data).toHaveLength(1);
  });

  it("GET /resources/:resourceId enforces Batch A vs Batch B entitlement (HTTP 403)", async () => {
    const getHandler = getRouteHandler(resourcesRouter, "/:resourceId", "get");

    // Batch A student denied Batch B resource -> HTTP 403
    const deniedRes = createMockResponse();
    await getHandler(
      {
        params: { resourceId: "res-neet-batch-b-only" },
        user: {
          id: "usr-batch-a-student",
          role: "STUDENT",
          institutionId: "inst-apex-medical",
        },
      },
      deniedRes,
    );
    expect(deniedRes.statusCode).toBe(403);

    // Batch B student granted access with 60s signed URL -> HTTP 200
    const allowedRes = createMockResponse();
    await getHandler(
      {
        params: { resourceId: "res-neet-batch-b-only" },
        user: {
          id: "usr-batch-b-student",
          role: "STUDENT",
          institutionId: "inst-apex-medical",
        },
      },
      allowedRes,
    );
    expect(allowedRes.statusCode).toBe(200);
    expect(
      (allowedRes.body.data as { access: { expiresInSeconds: number } }).access.expiresInSeconds,
    ).toBe(60);
  });

  it("GET /resources/signed-download returns HTTP 403 for expired signed URLs (> 60s)", async () => {
    const signedHandler = getRouteHandler(resourcesRouter, "/signed-download", "get");
    const pastIssuedMs = Date.now() - 120_000; // 120 seconds ago (expired 60s ago)
    const expiredUrlObj = await storageClient.createSignedUrl(
      "resources",
      "neet-ug/biology/cell-cycle-master-notes.pdf",
      60,
      pastIssuedMs,
    );

    const parsed = new URL(expiredUrlObj.signedUrl);
    const res = createMockResponse();
    await signedHandler(
      {
        query: {
          path: parsed.searchParams.get("path"),
          expires: parsed.searchParams.get("expires"),
          sig: parsed.searchParams.get("sig"),
        },
      },
      res,
    );

    expect(res.statusCode).toBe(403);
    expect((res.body.error as { code: string }).code).toBe("SIGNED_URL_EXPIRED_OR_INVALID");
  });

  it("blocks STUDENT role from creating resources via requireRoles middleware (HTTP 403)", () => {
    const mw = requireRoles(["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"]);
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

  it("POST /resources allows FACULTY and PLATFORM_ADMIN to upload & immediately publish documents", async () => {
    const createHandler = getRouteHandler(resourcesRouter, "/", "post");
    const listHandler = getRouteHandler(resourcesRouter, "/", "get");

    const createRes = createMockResponse();
    await createHandler(
      {
        body: {
          title: "Faculty Uploaded IMAT Bioenergetics PDF",
          resourceType: "PDF",
          examVersionId: "ver-imat-2026",
          examTrackCode: "IMAT",
          contentScope: "PLATFORM",
          fileName: "bioenergetics-faculty.pdf",
          mimeType: "application/pdf",
          fileSizeBytes: 512000,
          publishImmediately: true,
        },
        user: {
          id: "usr-demo-faculty",
          role: "FACULTY",
          institutionId: "inst-apex-medical",
        },
      },
      createRes,
    );

    expect(createRes.statusCode).toBe(201);
    expect((createRes.body.data as { status: string }).status).toBe("PUBLISHED");

    const listRes = createMockResponse();
    await listHandler(
      {
        query: { examTrack: "IMAT" },
        user: { id: "usr-demo-imat", role: "STUDENT", institutionId: null },
      },
      listRes,
    );
    expect(listRes.statusCode).toBe(200);
    const titles = (listRes.body.data as Array<{ title: string }>).map((r) => r.title);
    expect(titles).toContain("Faculty Uploaded IMAT Bioenergetics PDF");
  });

  it("executes full Assessment Engine lifecycle (/assessments -> /attempts -> autosave -> submit -> result)", async () => {
    const listHandler = getRouteHandler(assessmentsRouter, "/assessments", "get");
    const startHandler = getRouteHandler(assessmentsRouter, "/attempts", "post");
    const autosaveHandler = getRouteHandler(assessmentsRouter, "/attempts/:id/answers", "put");
    const submitHandler = getRouteHandler(assessmentsRouter, "/attempts/:id/submit", "post");
    const resultHandler = getRouteHandler(assessmentsRouter, "/attempts/:id/result", "get");

    const listRes = createMockResponse();
    await listHandler({ query: { examTrack: "IMAT" } }, listRes);
    expect(listRes.statusCode).toBe(200);
    expect((listRes.body.data as Array<{ examTrack: string }>)[0].examTrack).toBe("IMAT");

    const startRes = createMockResponse();
    await startHandler(
      {
        body: { assessmentId: "assmt-imat-sim-01" },
        user: { id: "usr-demo-imat", role: "STUDENT", institutionId: null },
      },
      startRes,
    );
    expect(startRes.statusCode).toBe(201);
    const attemptId = (startRes.body.data as { attemptId: string }).attemptId;

    const saveRes = createMockResponse();
    await autosaveHandler(
      {
        params: { id: attemptId },
        body: {
          questionVersionId: "qv-imat-1",
          selectedOptionIds: ["q-im-1-b"],
          isMarkedForReview: false,
        },
        user: { id: "usr-demo-imat", role: "STUDENT", institutionId: null },
      },
      saveRes,
    );
    expect(saveRes.statusCode).toBe(200);

    const submitRes = createMockResponse();
    await submitHandler(
      {
        params: { id: attemptId },
        user: { id: "usr-demo-imat", role: "STUDENT", institutionId: null },
      },
      submitRes,
    );
    expect(submitRes.statusCode).toBe(200);
    expect((submitRes.body.data as { rawScore: number }).rawScore).toBe(1.5);

    const getRes = createMockResponse();
    await resultHandler(
      {
        params: { id: attemptId },
        user: { id: "usr-demo-imat", role: "STUDENT", institutionId: null },
      },
      getRes,
    );
    expect(getRes.statusCode).toBe(200);
    expect((getRes.body.data as { correctCount: number }).correctCount).toBe(1);
  });
});
