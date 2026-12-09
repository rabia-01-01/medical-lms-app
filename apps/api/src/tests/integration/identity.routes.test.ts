import { describe, it, expect, beforeEach } from "vitest";
import { createIdentityRouter } from "../../domains/identity/identity.routes";
import { IdentityService } from "../../domains/identity/identity.service";
import { InMemoryIdentityRepository } from "../../domains/identity/identity.repository";

function createMockResponse() {
  const headers: Record<string, any> = {};
  const res: any = {
    statusCode: 200,
    body: null,
    setHeader(key: string, value: any) {
      headers[key.toLowerCase()] = value;
      return this;
    },
    getHeader(key: string) {
      return headers[key.toLowerCase()];
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: any) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe("Identity & Dual-Track Routes (Router Integration)", () => {
  let repository: InMemoryIdentityRepository;
  let service: IdentityService;
  let router: ReturnType<typeof createIdentityRouter>;

  beforeEach(() => {
    repository = new InMemoryIdentityRepository();
    service = new IdentityService(repository);
    router = createIdentityRouter(service);
  });

  function getHandler(path: string, method: "get" | "post" | "patch") {
    const layer = (router as any).stack.find(
      (l: any) => l.route?.path === path && l.route?.methods?.[method],
    );
    if (!layer) {
      throw new Error(`Route not found: ${method.toUpperCase()} ${path}`);
    }
    // Return controller handler (last item in route stack)
    return layer.route.stack[layer.route.stack.length - 1].handle;
  }

  it("GET /me returns current user profile", async () => {
    const handler = getHandler("/me", "get");
    const req: any = {
      user: { id: "usr-student-test", role: "STUDENT", institutionId: null },
      headers: {},
    };
    const res = createMockResponse();

    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe("usr-student-test");
    expect(res.body.data.status).toBe("ACTIVE");
    expect(Array.isArray(res.body.data.activeTracks)).toBe(true);
  });

  it("POST /me/exam-access enrolls student into NEET-UG track", async () => {
    const handler = getHandler("/me/exam-access", "post");
    const req: any = {
      user: { id: "usr-student-test", role: "STUDENT", institutionId: null },
      body: {
        trackCode: "NEET_UG",
        examYear: 2026,
      },
      headers: {},
    };
    const res = createMockResponse();

    await handler(req, res);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.examTrackCode).toBe("NEET_UG");
    expect(res.body.data.examYear).toBe(2026);
  });

  it("POST /me/exam-access enrolls student into IMAT track (Dual-Track)", async () => {
    const handler = getHandler("/me/exam-access", "post");
    const req: any = {
      user: { id: "usr-student-test", role: "STUDENT", institutionId: null },
      body: {
        trackCode: "IMAT",
        examYear: 2026,
      },
      headers: {},
    };
    const res = createMockResponse();

    await handler(req, res);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.examTrackCode).toBe("IMAT");
    expect(res.body.data.examYear).toBe(2026);
  });

  it("GET /me/exam-access returns all active student accesses", async () => {
    // Seed NEET and IMAT accesses
    await service.selectExamTrack("usr-student-test", { trackCode: "NEET_UG", examYear: 2026 });
    await service.selectExamTrack("usr-student-test", { trackCode: "IMAT", examYear: 2026 });

    const handler = getHandler("/me/exam-access", "get");
    const req: any = {
      user: { id: "usr-student-test", role: "STUDENT", institutionId: null },
      headers: {},
    };
    const res = createMockResponse();

    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(2);
    const trackCodes = res.body.data.map((a: any) => a.examTrackCode);
    expect(trackCodes).toContain("NEET_UG");
    expect(trackCodes).toContain("IMAT");
  });

  it("PATCH /me updates profile name", async () => {
    const handler = getHandler("/me", "patch");
    const req: any = {
      user: { id: "usr-student-test", role: "STUDENT", institutionId: null },
      body: {
        fullName: "Aspirant Sharma",
      },
      headers: {},
    };
    const res = createMockResponse();

    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.fullName).toBe("Aspirant Sharma");
  });

  it("POST /me/exam-access validates payload and rejects invalid exam track", async () => {
    const handler = getHandler("/me/exam-access", "post");
    const req: any = {
      user: { id: "usr-student-test", role: "STUDENT", institutionId: null },
      body: {
        trackCode: "INVALID_EXAM",
        examYear: 2026,
      },
      headers: {},
    };
    const res = createMockResponse();

    await handler(req, res);

    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe("VALIDATION_FAILED");
  });
});
