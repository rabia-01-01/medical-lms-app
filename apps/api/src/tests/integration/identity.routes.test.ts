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

  it("enforces Admin-only registration and verifies login credentials for Student, Faculty, and Consultant Agent", async () => {
    const registerHandler = getHandler("/auth/register", "post");
    const loginHandler = getHandler("/auth/login", "post");

    // Non-admin user blocked from registering accounts (403)
    const blockedReq: any = {
      user: { id: "usr-stu", role: "STUDENT", institutionId: null },
      body: {
        fullName: "Unauthorized User",
        email: "alice@admin.in",
        password: "Password123",
        role: "STUDENT",
        examTrack: "NEET_UG",
      },
    };
    const blockedRes = createMockResponse();
    await registerHandler(blockedReq, blockedRes);
    expect(blockedRes.statusCode).toBe(403);

    // Admin registers a Consultant Agent
    const regReq: any = {
      user: { id: "usr-demo-admin", role: "PLATFORM_ADMIN", institutionId: "inst-apex-medical" },
      body: {
        fullName: "Vikram Consultant",
        email: "vikram.consultant@medprep.app",
        password: "AgentPass@99",
        role: "CONSULTANT_AGENT",
        examTrack: "BOTH",
        referralCode: "VIKRAM99",
      },
    };
    const regRes = createMockResponse();
    await registerHandler(regReq, regRes);
    expect(regRes.statusCode).toBe(201);
    expect(regRes.body.data.role).toBe("CONSULTANT_AGENT");
    expect(regRes.body.data.referralCode).toBe("VIKRAM99");

    // Consultant Agent signs in with valid password (200)
    const loginOkRes = createMockResponse();
    await loginHandler(
      {
        body: { email: "vikram.consultant@medprep.app", password: "AgentPass@99" },
      },
      loginOkRes,
    );
    expect(loginOkRes.statusCode).toBe(200);
    expect(loginOkRes.body.data.user.role).toBe("CONSULTANT_AGENT");
    expect(loginOkRes.body.data.user.referralCode).toBe("VIKRAM99");

    // Wrong password rejected with 401
    const loginBadRes = createMockResponse();
    await loginHandler(
      {
        body: { email: "vikram.consultant@medprep.app", password: "WrongPassword" },
      },
      loginBadRes,
    );
    expect(loginBadRes.statusCode).toBe(401);
  });

  it("supports portal signup, one-time initial Admin setup lock, password reset, and self account deletion", async () => {
    const setupHandler = getHandler("/auth/setup-status", "get");
    const signupHandler = getHandler("/auth/signup", "post");
    const loginHandler = getHandler("/auth/login", "post");
    const resetHandler = getHandler("/auth/reset-password", "post");
    const deleteHandler = getHandler("/auth/delete-account", "post");

    // Initial Admin setup starts available
    const setupBefore = createMockResponse();
    await setupHandler({}, setupBefore);
    expect(setupBefore.statusCode).toBe(200);
    expect(setupBefore.body.data.adminSetupAvailable).toBe(true);

    // One-time Admin registration succeeds once
    const adminSignupRes = createMockResponse();
    await signupHandler(
      {
        body: {
          fullName: "First Portal Admin",
          email: "alice@admin.in",
          password: "AdminPass@123",
          role: "INSTITUTE_ADMIN",
          examTrack: "BOTH",
        },
      },
      adminSignupRes,
    );
    expect(adminSignupRes.statusCode).toBe(201);
    expect(adminSignupRes.body.data.user.email).toBe("alice@admin.in");
    expect(adminSignupRes.body.data.user.role).toBe("INSTITUTE_ADMIN");

    // Second Admin signup via public portal is automatically disabled (403)
    const secondAdminRes = createMockResponse();
    await signupHandler(
      {
        body: {
          fullName: "Second Admin",
          email: "second@admin.in",
          password: "AdminPass@123",
          role: "PLATFORM_ADMIN",
          examTrack: "BOTH",
        },
      },
      secondAdminRes,
    );
    expect(secondAdminRes.statusCode).toBe(403);

    // Student signup & password reset & login
    const stuSignupRes = createMockResponse();
    await signupHandler(
      {
        body: {
          fullName: "Aarav Student",
          email: "aarav.student@example.com",
          password: "OldPassword1",
          role: "STUDENT",
          examTrack: "IMAT",
        },
      },
      stuSignupRes,
    );
    expect(stuSignupRes.statusCode).toBe(201);

    const resetRes = createMockResponse();
    await resetHandler(
      { body: { email: "aarav.student@example.com", newPassword: "NewPassword1" } },
      resetRes,
    );
    expect(resetRes.statusCode).toBe(200);

    const loginRes = createMockResponse();
    await loginHandler(
      { body: { email: "aarav.student@example.com", password: "NewPassword1" } },
      loginRes,
    );
    expect(loginRes.statusCode).toBe(200);

    // Self-delete requires valid password
    const badDelRes = createMockResponse();
    await deleteHandler(
      { body: { email: "aarav.student@example.com", password: "WrongPassword" } },
      badDelRes,
    );
    expect(badDelRes.statusCode).toBe(401);

    const okDelRes = createMockResponse();
    await deleteHandler(
      { body: { email: "aarav.student@example.com", password: "NewPassword1" } },
      okDelRes,
    );
    expect(okDelRes.statusCode).toBe(200);

    // Deleting the enrolled portal admin re-opens one-time Admin Registration
    const delAdminRes = createMockResponse();
    await deleteHandler(
      { body: { email: "alice@admin.in", password: "AdminPass@123" } },
      delAdminRes,
    );
    expect(delAdminRes.statusCode).toBe(200);

    const setupAfter = createMockResponse();
    await setupHandler({}, setupAfter);
    expect(setupAfter.statusCode).toBe(200);
    expect(setupAfter.body.data.adminSetupAvailable).toBe(true);
  });

  it("supports forgot-password 1-time reset codes, single-use, 5-attempt lockout, admin reset code, direct reset, and suspend-admin", async () => {
    const { createGrowthRouter } = await import("../../domains/platform/platform.routes");
    const growthRouter = createGrowthRouter();
    const getGrowthHandler = (path: string, method: "post") => {
      const layer = (growthRouter as any).stack.find(
        (l: any) => l.route?.path === path && l.route?.methods?.[method],
      );
      return layer.route.stack[layer.route.stack.length - 1].handle;
    };

    const signupHandler = getHandler("/auth/signup", "post");
    const loginHandler = getHandler("/auth/login", "post");
    const forgotHandler = getHandler("/auth/forgot-password", "post");
    const resetHandler = getHandler("/auth/reset-password", "post");
    const issueCodeHandler = getGrowthHandler("/admin/users/:id/reset-code", "post");
    const directResetHandler = getGrowthHandler("/admin/users/:id/reset-password", "post");
    const suspendAdminHandler = getGrowthHandler("/admin/users/:id/suspend-admin", "post");

    const studentEmail = `recovery.${Date.now()}@example.com`;
    const stuSignup = createMockResponse();
    await signupHandler(
      {
        body: {
          fullName: "Recovery Student",
          email: studentEmail,
          password: "oldPassword123",
          role: "STUDENT",
          examTrack: "NEET_UG",
        },
      },
      stuSignup,
    );
    expect(stuSignup.statusCode).toBe(201);
    const studentId = stuSignup.body.data.user.id;

    // Unknown email returns 404
    const missingRes = createMockResponse();
    await forgotHandler({ body: { email: "nobody.missing@example.com" } }, missingRes);
    expect(missingRes.statusCode).toBe(404);

    // Request password reset auto-generates formatted 1-time code without exposing hashes
    const forgotRes = createMockResponse();
    await forgotHandler({ body: { email: studentEmail } }, forgotRes);
    expect(forgotRes.statusCode).toBe(200);
    expect(forgotRes.body.data.requested).toBe(true);
    expect(forgotRes.body.data.resetCode).toMatch(/^[A-F0-9]{4}-[A-F0-9]{4}$/);
    expect(forgotRes.body.data.user.passwordResetRequested).toBe(true);
    expect(forgotRes.body.data.user.hasActiveResetCode).toBe(true);
    expect("resetCodeHash" in forgotRes.body.data.user).toBe(false);
    expect("passwordHash" in forgotRes.body.data.user).toBe(false);

    // Wrong code rejected (400)
    const wrongCode = createMockResponse();
    await resetHandler(
      { body: { email: studentEmail, code: "0000-0000", newPassword: "newPassword999" } },
      wrongCode,
    );
    expect(wrongCode.statusCode).toBe(400);

    // Valid code resets password and clears flags
    const validReset = createMockResponse();
    await resetHandler(
      {
        body: {
          email: studentEmail,
          code: forgotRes.body.data.resetCode,
          newPassword: "newPassword999",
        },
      },
      validReset,
    );
    expect(validReset.statusCode).toBe(200);
    expect(validReset.body.data.user.passwordResetRequested).toBe(false);
    expect(validReset.body.data.user.hasActiveResetCode).toBe(false);

    // Old password fails, new password works
    const oldLogin = createMockResponse();
    await loginHandler({ body: { email: studentEmail, password: "oldPassword123" } }, oldLogin);
    expect(oldLogin.statusCode).toBe(401);
    const newLogin = createMockResponse();
    await loginHandler({ body: { email: studentEmail, password: "newPassword999" } }, newLogin);
    expect(newLogin.statusCode).toBe(200);

    // Reused code rejected (400)
    const reuseRes = createMockResponse();
    await resetHandler(
      {
        body: {
          email: studentEmail,
          code: forgotRes.body.data.resetCode,
          newPassword: "anotherPassword1",
        },
      },
      reuseRes,
    );
    expect(reuseRes.statusCode).toBe(400);

    // Admin issues code, verify 5-attempt brute-force lockout
    const adminUser = { id: "usr-demo-admin", role: "PLATFORM_ADMIN", institutionId: null };
    const issued = createMockResponse();
    await issueCodeHandler({ params: { id: studentId }, user: adminUser }, issued);
    expect(issued.statusCode).toBe(200);
    expect(issued.body.data.resetCode).toMatch(/^[A-F0-9]{4}-[A-F0-9]{4}$/);

    for (let i = 0; i < 5; i += 1) {
      const badTry = createMockResponse();
      await resetHandler(
        { body: { email: studentEmail, code: "BAD0-CODE", newPassword: "hackedPassword1" } },
        badTry,
      );
      expect(badTry.statusCode).toBe(400);
    }
    const lockedRes = createMockResponse();
    await resetHandler(
      {
        body: {
          email: studentEmail,
          code: issued.body.data.resetCode,
          newPassword: "validAfterLockout",
        },
      },
      lockedRes,
    );
    expect(lockedRes.statusCode).toBe(400);

    // Non-admin blocked from issuing reset code (403)
    const nonAdminRes = createMockResponse();
    await issueCodeHandler(
      { params: { id: studentId }, user: { id: studentId, role: "STUDENT", institutionId: null } },
      nonAdminRes,
    );
    expect(nonAdminRes.statusCode).toBe(403);

    // Admin direct password reset works
    const directRes = createMockResponse();
    await directResetHandler(
      {
        params: { id: studentId },
        body: { newPassword: "adminAssignedPass1" },
        user: adminUser,
      },
      directRes,
    );
    expect(directRes.statusCode).toBe(200);
    const directLogin = createMockResponse();
    await loginHandler(
      { body: { email: studentEmail, password: "adminAssignedPass1" } },
      directLogin,
    );
    expect(directLogin.statusCode).toBe(200);

    // First-time admin registers and suspends self -> deletes & re-opens 1-time setup
    const adminEmail = `suspend.admin.${Date.now()}@example.com`;
    const firstAdmin = createMockResponse();
    await signupHandler(
      {
        body: {
          fullName: "First Suspend Admin",
          email: adminEmail,
          password: "adminPassword123",
          role: "PLATFORM_ADMIN",
          examTrack: "BOTH",
        },
      },
      firstAdmin,
    );
    expect(firstAdmin.statusCode).toBe(201);
    const adminId = firstAdmin.body.data.user.id;

    const suspendRes = createMockResponse();
    await suspendAdminHandler(
      {
        params: { id: adminId },
        user: { id: adminId, role: "PLATFORM_ADMIN", institutionId: null },
      },
      suspendRes,
    );
    expect(suspendRes.statusCode).toBe(200);
    expect(suspendRes.body.data.deletedSelf).toBe(true);
    expect(suspendRes.body.data.adminRegistrationOpen).toBe(true);
  });
});
