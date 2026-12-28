import fs from "node:fs";
import path from "node:path";
import { describe, it, expect, beforeEach } from "vitest";
import { createApp } from "../../app";
import { InMemoryAssessmentsRepository } from "../../domains/assessments/assessments.repository";
import {
  AssessmentsService,
  AssessmentForbiddenError,
} from "../../domains/assessments/assessments.service";
import {
  InMemoryPlatformRepository,
  PlatformService,
  createGrowthRouter,
} from "../../domains/platform";
import { createAnalyticsRouter, AnalyticsService } from "../../domains/analytics";

function createMockRes() {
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

function getExpressRouteHandler(
  routerOrApp: unknown,
  routePath: string,
  method: "get" | "post" | "put" | "patch" | "delete",
) {
  const target = routerOrApp as {
    _router?: {
      stack: Array<{
        route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: Function }> };
      }>;
    };
    stack?: Array<{
      route?: { path: string; methods: Record<string, boolean>; stack: Array<{ handle: Function }> };
    }>;
  };
  const stack = target.stack ?? target._router?.stack ?? [];
  const layer = stack.find((l) => l.route?.path === routePath && l.route?.methods?.[method]);
  if (!layer || !layer.route) {
    throw new Error(`Route not found: ${method.toUpperCase()} ${routePath}`);
  }
  return layer.route.stack[layer.route.stack.length - 1].handle;
}

describe("Phase 6: Operational Hardening, Concurrency, Security & Pilot Launch Gate", () => {
  let assessmentsRepo: InMemoryAssessmentsRepository;
  let assessmentsService: AssessmentsService;
  let platformRepo: InMemoryPlatformRepository;
  let platformService: PlatformService;

  const adminUser = {
    id: "usr-p6-admin",
    role: "PLATFORM_ADMIN" as const,
    institutionId: "inst-apex-medical",
    email: "admin.p6@medprep.app",
  };
  const studentA = {
    id: "usr-p6-student-a",
    role: "STUDENT" as const,
    institutionId: null,
    email: "student.a@medprep.app",
  };
  const studentB = {
    id: "usr-p6-student-b",
    role: "STUDENT" as const,
    institutionId: null,
    email: "student.b@medprep.app",
  };

  beforeEach(() => {
    assessmentsRepo = new InMemoryAssessmentsRepository();
    assessmentsService = new AssessmentsService(assessmentsRepo);
    platformRepo = new InMemoryPlatformRepository();
    platformService = new PlatformService(platformRepo);
  });

  // 6.1 Load & Concurrency Testing
  it("handles 100 concurrent student attempts with autosaves under p95 < 500ms", async () => {
    const publishedNeet = await assessmentsService.listAssessments("NEET_UG");
    expect(publishedNeet.length).toBeGreaterThan(0);
    const assessmentId = publishedNeet[0].id;

    const latenciesMs: number[] = [];
    const students = Array.from({ length: 100 }, (_, i) => `usr-load-${i}`);

    const results = await Promise.all(
      students.map(async (studentId) => {
        const t0 = performance.now();
        const attempt = await assessmentsService.startAttempt(studentId, assessmentId);
        const firstQuestion = attempt.questions[0];
        const firstOption = firstQuestion.options[0];

        await assessmentsService.autosaveAnswer(studentId, attempt.attemptId, {
          questionVersionId: firstQuestion.questionVersionId,
          selectedOptionIds: [firstOption.id],
          isMarkedForReview: false,
        });
        const submitted = await assessmentsService.submitAttempt(studentId, attempt.attemptId);
        latenciesMs.push(performance.now() - t0);
        return submitted;
      }),
    );

    expect(results).toHaveLength(100);
    results.forEach((res) => {
      expect(res.examTrack).toBe("NEET_UG");
      expect(typeof res.rawScore).toBe("number");
    });

    const sorted = [...latenciesMs].sort((a, b) => a - b);
    const p95 = sorted[Math.floor(sorted.length * 0.95)];
    expect(p95).toBeLessThan(500);
  });

  it("enforces idempotency under parallel duplicate submissions", async () => {
    const list = await assessmentsService.listAssessments("IMAT");
    expect(list.length).toBeGreaterThan(0);
    const attempt = await assessmentsService.startAttempt(studentA.id, list[0].id);

    const [sub1, sub2, sub3] = await Promise.all([
      assessmentsService.submitAttempt(studentA.id, attempt.attemptId),
      assessmentsService.submitAttempt(studentA.id, attempt.attemptId),
      assessmentsService.submitAttempt(studentA.id, attempt.attemptId),
    ]);

    expect(sub1.attemptId).toBe(sub2.attemptId);
    expect(sub2.attemptId).toBe(sub3.attemptId);
    expect(sub1.rawScore).toBe(sub2.rawScore);
    expect(sub2.rawScore).toBe(sub3.rawScore);
    expect(sub1.examTrack).toBe("IMAT");
  });

  // 6.2 Security, Isolation & Answer-Key Confidentiality
  it("blocks cross-user autosave and submission on another student's attempt", async () => {
    const list = await assessmentsService.listAssessments("NEET_UG");
    const attempt = await assessmentsService.startAttempt(studentA.id, list[0].id);
    const q = attempt.questions[0];

    await expect(
      assessmentsService.autosaveAnswer(studentB.id, attempt.attemptId, {
        questionVersionId: q.questionVersionId,
        selectedOptionIds: [q.options[0].id],
        isMarkedForReview: false,
      }),
    ).rejects.toBeInstanceOf(AssessmentForbiddenError);

    await expect(
      assessmentsService.submitAttempt(studentB.id, attempt.attemptId),
    ).rejects.toBeInstanceOf(AssessmentForbiddenError);
  });

  it("strips confidential answer keys from student-facing active attempt payloads", async () => {
    const neetList = await assessmentsService.listAssessments("NEET_UG");
    const attempt = await assessmentsService.startAttempt(studentA.id, neetList[0].id);

    for (const q of attempt.questions) {
      const serialized = JSON.stringify(q);
      expect(serialized).not.toContain("correctOptionKey");
      expect(serialized).not.toContain("acceptedOptionIds");
      expect(serialized).not.toContain("explanation");
      expect(q.options.length).toBe(4);
    }

    const imatList = await assessmentsService.listAssessments("IMAT");
    const imatAttempt = await assessmentsService.startAttempt(studentA.id, imatList[0].id);
    for (const q of imatAttempt.questions) {
      expect(q.options.length).toBe(5);
    }
  });

  it("blocks students from calling privileged admin and cohort analytics routes", () => {
    const growthRouter = createGrowthRouter(platformService);
    const createUserLayer = (
      growthRouter as unknown as {
        stack: Array<{
          route?: {
            path: string;
            methods: Record<string, boolean>;
            stack: Array<{ handle: Function }>;
          };
        }>;
      }
    ).stack.find((l) => l.route?.path === "/admin/users" && l.route?.methods?.post);
    expect(createUserLayer?.route).toBeDefined();

    const roleMiddleware = createUserLayer!.route!.stack[0].handle;
    const req = { user: studentA, body: {} };
    const res = createMockRes();
    let nextCalled = false;
    roleMiddleware(req, res, () => {
      nextCalled = true;
    });
    expect(nextCalled).toBe(false);
    expect(res.statusCode).toBe(403);

    const analyticsRouter = createAnalyticsRouter(new AnalyticsService(assessmentsRepo));
    const cohortLayer = (
      analyticsRouter as unknown as {
        stack: Array<{
          route?: {
            path: string;
            methods: Record<string, boolean>;
            stack: Array<{ handle: Function }>;
          };
        }>;
      }
    ).stack.find((l) => l.route?.path === "/cohort" && l.route?.methods?.get);
    expect(cohortLayer?.route).toBeDefined();

    const cohortRoleMw = cohortLayer!.route!.stack[0].handle;
    const cohortRes = createMockRes();
    let cohortNext = false;
    cohortRoleMw({ user: studentA }, cohortRes, () => {
      cohortNext = true;
    });
    expect(cohortNext).toBe(false);
    expect(cohortRes.statusCode).toBe(403);
  });

  it("ensures built web client bundle contains zero backend secrets", () => {
    const distDir = path.resolve(process.cwd(), "../web/dist/assets");
    if (!fs.existsSync(distDir)) {
      return;
    }
    const files = fs.readdirSync(distDir).filter((f) => f.endsWith(".js") || f.endsWith(".map"));
    expect(files.length).toBeGreaterThan(0);

    const forbiddenPatterns = [
      "GROQ_API_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
      "DATABASE_URL",
      "gsk_",
    ];

    for (const file of files) {
      const content = fs.readFileSync(path.join(distDir, file), "utf8");
      for (const pattern of forbiddenPatterns) {
        expect(content, `Secret marker ${pattern} leaked in ${file}`).not.toContain(pattern);
      }
    }
  });

  // 6.3 Health & Operational Readiness
  it("exposes /health and /ready telemetry endpoints without sensitive values", () => {
    const app = createApp();
    const healthHandler = getExpressRouteHandler(app, "/health", "get");
    const readyHandler = getExpressRouteHandler(app, "/ready", "get");

    const healthRes = createMockRes();
    healthHandler({}, healthRes);
    expect(healthRes.statusCode).toBe(200);
    expect(healthRes.body.status).toBe("ok");
    expect(healthRes.body.service).toBe("MedPrep-api");

    const readyRes = createMockRes();
    readyHandler({}, readyRes);
    expect(readyRes.statusCode).toBe(200);
    expect(readyRes.body.status).toBe("ready");
    expect(typeof readyRes.body.uptimeSeconds).toBe("number");
    expect(readyRes.body.checks).toEqual({ process: "ok", apiRouter: "ok" });
    expect(JSON.stringify(readyRes.body)).not.toContain("KEY");
    expect(JSON.stringify(readyRes.body)).not.toContain("DATABASE_URL");
  });

  // 6.4 Pilot Onboarding & Admin Approval Gate
  it("keeps newly enrolled non-admin users PENDING until approved by an Admin", async () => {
    const created = await platformRepo.createAdminUser(
      {
        fullName: "Pilot Aspirant",
        email: "pilot.aspirant@medprep.app",
        password: "StrongPassword@1",
        role: "STUDENT",
        examTrack: "NEET_UG",
      },
      "PENDING",
    );
    expect(created.status).toBe("PENDING");

    const approved = await platformService.approveAdminUser(adminUser, created.id);
    expect(approved.status).toBe("ACTIVE");
  });
});
