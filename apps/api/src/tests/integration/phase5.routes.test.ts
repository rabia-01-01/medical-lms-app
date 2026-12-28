import { describe, it, expect, beforeEach } from "vitest";
import {
  createGrowthRouter,
  InMemoryPlatformRepository,
  PlatformService,
} from "../../domains/platform";
import { StudyAssistantService } from "../../domains/learning/study-assistant.service";
import { StudentProgressController } from "../../domains/learning/student-progress.controller";
import { StudentProgressService } from "../../domains/learning/student-progress.service";
import {
  createCommunicationRouter,
  CommunicationService,
  InMemoryCommunicationRepository,
} from "../../domains/communication";
import { createAnalyticsRouter, AnalyticsService } from "../../domains/analytics";
import { InMemoryAssessmentsRepository } from "../../domains/assessments";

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
  router: ReturnType<typeof createGrowthRouter>,
  path: string,
  method: "get" | "post" | "patch" | "delete",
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

describe("Phase 5: Growth — Plans, Checkout, Institute Onboarding, AI Tutor, Calendar & Cohort Analytics", () => {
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

  let platformRepo: InMemoryPlatformRepository;
  let platformService: PlatformService;

  beforeEach(() => {
    platformRepo = new InMemoryPlatformRepository();
    platformService = new PlatformService(platformRepo);
  });

  it("supports student & institute subscription plans with server-authoritative checkout and RBAC", async () => {
    const router = createGrowthRouter(platformService);
    const listPlansH = getRouteHandler(router, "/plans", "get");
    const checkoutH = getRouteHandler(router, "/checkout", "post");
    const mySubH = getRouteHandler(router, "/subscriptions/me", "get");

    const plansRes = createMockResponse();
    await listPlansH({ query: {}, user: student }, plansRes);
    expect(plansRes.statusCode).toBe(200);
    expect((plansRes.body.data as unknown[]).length).toBeGreaterThanOrEqual(4);

    // Student completes checkout for NEET_UG_PRO
    const stuCheckoutRes = createMockResponse();
    await checkoutH(
      {
        body: {
          planCode: "NEET_UG_PRO",
          billingCycle: "ANNUAL",
          paymentMethod: "UPI",
        },
        user: student,
      },
      stuCheckoutRes,
    );
    expect(stuCheckoutRes.statusCode).toBe(201);
    const subData = stuCheckoutRes.body.data as {
      subscription: { planCode: string; amountPaidInr: number; status: string };
      payment: { status: string };
    };
    expect(subData.subscription.planCode).toBe("NEET_UG_PRO");
    expect(subData.subscription.amountPaidInr).toBe(3999);
    expect(subData.subscription.status).toBe("ACTIVE");
    expect(subData.payment.status).toBe("SUCCEEDED");

    const mySubRes = createMockResponse();
    await mySubH({ user: student }, mySubRes);
    expect(mySubRes.statusCode).toBe(200);
    expect((mySubRes.body.data as { planCode: string }).planCode).toBe("NEET_UG_PRO");

    // Student cannot purchase INSTITUTE plan (403)
    const blockedRes = createMockResponse();
    await checkoutH(
      {
        body: {
          planCode: "INSTITUTE_STARTER",
          billingCycle: "ANNUAL",
          paymentMethod: "INVOICE",
        },
        user: student,
      },
      blockedRes,
    );
    expect(blockedRes.statusCode).toBe(403);
  });

  it("enforces PLATFORM_ADMIN-only onboarding for additional coaching institutes", async () => {
    const router = createGrowthRouter(platformService);
    const onboardH = getRouteHandler(router, "/institutes", "post");
    const statusH = getRouteHandler(router, "/institutes/:id/status", "patch");

    // Faculty cannot onboard institutes (403)
    const facRes = createMockResponse();
    await onboardH(
      {
        body: {
          name: "Unauthorized Academy",
          code: "UNAUTH_MED",
          city: "Delhi",
          country: "India",
          adminEmail: "head@unauth.edu",
          supportedTracks: "NEET_UG",
          seatLimit: 100,
        },
        user: faculty,
      },
      facRes,
    );
    expect(facRes.statusCode).toBe(403);

    // Platform Admin onboards a new IMAT+NEET institute
    const okRes = createMockResponse();
    await onboardH(
      {
        body: {
          name: "Milano Med Prep Academy",
          code: "MILANO_MED",
          city: "Milan",
          country: "Italy",
          adminEmail: "director@milanomed.it",
          supportedTracks: "BOTH",
          seatLimit: 300,
        },
        user: admin,
      },
      okRes,
    );
    expect(okRes.statusCode).toBe(201);
    const created = okRes.body.data as { id: string; code: string; status: string };
    expect(created.code).toBe("MILANO_MED");
    expect(created.status).toBe("ACTIVE");

    // Duplicate code rejected with 409
    const dupRes = createMockResponse();
    await onboardH(
      {
        body: {
          name: "Duplicate Academy",
          code: "MILANO_MED",
          city: "Milan",
          country: "Italy",
          adminEmail: "dup@milanomed.it",
          supportedTracks: "IMAT",
          seatLimit: 150,
        },
        user: admin,
      },
      dupRes,
    );
    expect(dupRes.statusCode).toBe(409);

    const suspendRes = createMockResponse();
    await statusH(
      {
        params: { id: created.id },
        body: { status: "SUSPENDED" },
        user: admin,
      },
      suspendRes,
    );
    expect(suspendRes.statusCode).toBe(200);
    expect((suspendRes.body.data as { status: string }).status).toBe("SUSPENDED");
  });

  it("provides track-isolated AI Study Tutor responses without cross-track mixing", async () => {
    const controller = new StudentProgressController(
      new StudentProgressService(),
      new StudyAssistantService(),
    );

    const neetRes = createMockResponse();
    await controller.askStudyAssistant(
      {
        body: {
          examTrack: "NEET_UG",
          subject: "Physics",
          topic: "Electrostatics",
          question: "Why does the electric field inside a hollow charged conductor equal zero?",
        },
        user: student,
      } as never,
      neetRes as never,
    );
    expect(neetRes.statusCode).toBe(201);
    const neetData = neetRes.body.data as { examTrack: string; answer: string };
    expect(neetData.examTrack).toBe("NEET_UG");
    expect(neetData.answer).toContain("NEET-UG");

    const imatRes = createMockResponse();
    await controller.askStudyAssistant(
      {
        body: {
          examTrack: "IMAT",
          subject: "Logical Reasoning",
          topic: "Necessary vs Sufficient Conditions",
          question: "How do I negate an all-quantified premise in IMAT Section 1?",
        },
        user: student,
      } as never,
      imatRes as never,
    );
    expect(imatRes.statusCode).toBe(201);
    const imatData = imatRes.body.data as { examTrack: string; answer: string };
    expect(imatData.examTrack).toBe("IMAT");
    expect(imatData.answer).toContain("IMAT");

    const historyRes = createMockResponse();
    await controller.getStudyAssistantHistory(
      { query: { examTrack: "IMAT" }, user: student } as never,
      historyRes as never,
    );
    expect(historyRes.statusCode).toBe(200);
    const hist = historyRes.body.data as Array<{ examTrack: string }>;
    expect(hist.length).toBe(1);
    expect(hist[0].examTrack).toBe("IMAT");
  });

  it("manages academic calendar events (Faculty create, Admin delete) and track-isolated cohort analytics", async () => {
    const commRouter = createCommunicationRouter(
      new CommunicationService(new InMemoryCommunicationRepository()),
    );
    const createCalH = getRouteHandler(commRouter as never, "/calendar", "post");
    const deleteCalH = getRouteHandler(commRouter as never, "/calendar/:id", "delete");

    const createdEvt = createMockResponse();
    await createCalH(
      {
        body: {
          title: "NEET-UG Final Biology Revision Clinic",
          eventType: "DOUBT_SESSION",
          examTrack: "NEET_UG",
          startsAt: "2026-12-28T10:00:00.000Z",
          endsAt: "2026-12-28T11:30:00.000Z",
        },
        user: faculty,
      },
      createdEvt,
    );
    expect(createdEvt.statusCode).toBe(201);
    const eventId = (createdEvt.body.data as { id: string }).id;

    // Faculty cannot delete calendar events (403); Admin can delete (200)
    const facDel = createMockResponse();
    await deleteCalH({ params: { id: eventId }, user: faculty }, facDel);
    expect(facDel.statusCode).toBe(403);

    const adminDel = createMockResponse();
    await deleteCalH({ params: { id: eventId }, user: admin }, adminDel);
    expect(adminDel.statusCode).toBe(200);

    // Cohort Analytics preserves 720 vs 90 scale segregation
    const analyticsRouter = createAnalyticsRouter(
      new AnalyticsService(new InMemoryAssessmentsRepository()),
    );
    const cohortH = getRouteHandler(analyticsRouter as never, "/cohort", "get");

    const neetCohort = createMockResponse();
    await cohortH({ query: { examTrack: "NEET_UG" }, user: faculty }, neetCohort);
    expect(neetCohort.statusCode).toBe(200);
    expect((neetCohort.body.data as { maxScaleScore: number }).maxScaleScore).toBe(720);

    const imatCohort = createMockResponse();
    await cohortH({ query: { examTrack: "IMAT" }, user: faculty }, imatCohort);
    expect(imatCohort.statusCode).toBe(200);
    expect((imatCohort.body.data as { maxScaleScore: number }).maxScaleScore).toBe(90);
  });

  it("answers general medical & syllabus questions using neet_syllabus.json and imat_syllabus.json", async () => {
    const controller = new StudentProgressController(
      new StudentProgressService(),
      new StudyAssistantService(),
    );

    const bonesRes = createMockResponse();
    await controller.askStudyAssistant(
      {
        body: {
          examTrack: "NEET_UG",
          subject: "Biology (Botany & Zoology)",
          topic: "Cell Structure and Function",
          question: "how many bones in a human body?",
        },
        user: student,
      } as never,
      bonesRes as never,
    );
    expect(bonesRes.statusCode).toBe(201);
    const data = bonesRes.body.data as {
      subject: string;
      topic: string;
      answer: string;
      groundingNote: string;
    };
    expect(data.answer).toContain("206 bones");
    expect(data.answer).toContain("80");
    expect(data.answer).toContain("126");
    expect(data.groundingNote).toContain("neet_syllabus.json");
  });

  it("supports admin coupon codes, direct discounts, referral discounts, and server checkout", async () => {
    const router = createGrowthRouter(platformService);
    const createCouponH = getRouteHandler(router, "/coupons", "post");
    const validateH = getRouteHandler(router, "/coupons/validate", "post");
    const checkoutH = getRouteHandler(router, "/checkout", "post");
    const deleteCouponH = getRouteHandler(router, "/coupons/:id", "delete");

    // Admin creates a Referral Discount campaign
    const cpnRes = createMockResponse();
    await createCouponH(
      {
        body: {
          code: "MENTOR25",
          title: "Mentor Reference 25% Discount",
          discountCategory: "REFERRAL_DISCOUNT",
          discountType: "PERCENTAGE",
          discountValue: 25,
          referralSource: "MENTOR2026",
          applicableAudience: "STUDENT",
        },
        user: admin,
      },
      cpnRes,
    );
    expect(cpnRes.statusCode).toBe(201);
    const createdCoupon = cpnRes.body.data as { id: string; code: string };

    // Validate seeded Direct Discount (DIRECT500) auto-applies on DUAL_TRACK_PRO (7999 -> 7499)
    const directRes = createMockResponse();
    await validateH(
      {
        body: {
          planCode: "DUAL_TRACK_PRO",
          billingCycle: "ANNUAL",
        },
        user: student,
      },
      directRes,
    );
    expect(directRes.statusCode).toBe(200);
    expect((directRes.body.data as { finalAmountInr: number }).finalAmountInr).toBe(7499);

    // Checkout using Referral Source MENTOR2026 on NEET_UG_PRO (3999 -> 25% off => 2999)
    const refCheckout = createMockResponse();
    await checkoutH(
      {
        body: {
          planCode: "NEET_UG_PRO",
          billingCycle: "ANNUAL",
          paymentMethod: "UPI",
          referralSource: "MENTOR2026",
        },
        user: student,
      },
      refCheckout,
    );
    expect(refCheckout.statusCode).toBe(201);
    const tx = refCheckout.body.data as {
      subscription: {
        amountPaidInr: number;
        discountAppliedInr: number;
        appliedCouponCode: string;
      };
    };
    expect(tx.subscription.appliedCouponCode).toBe("MENTOR25");
    expect(tx.subscription.discountAppliedInr).toBe(1000);
    expect(tx.subscription.amountPaidInr).toBe(2999);

    // Admin deletes coupon
    const delCpn = createMockResponse();
    await deleteCouponH({ params: { id: createdCoupon.id }, user: admin }, delCpn);
    expect(delCpn.statusCode).toBe(200);
  });

  it("grants admin full add/delete over users, branches, plans, payments, polls, and community replies", async () => {
    const growthRouter = createGrowthRouter(platformService);
    const addUserH = getRouteHandler(growthRouter, "/admin/users", "post");
    const delUserH = getRouteHandler(growthRouter, "/admin/users/:id", "delete");
    const addPayH = getRouteHandler(growthRouter, "/admin/payments", "post");
    const delPayH = getRouteHandler(growthRouter, "/admin/payments/:id", "delete");
    const delInstH = getRouteHandler(growthRouter, "/institutes/:id", "delete");

    const newUsrRes = createMockResponse();
    await addUserH(
      {
        body: {
          fullName: "Admin Added Aspirant",
          email: "added.student@medprep.app",
          role: "STUDENT",
          examTrack: "NEET_UG",
        },
        user: admin,
      },
      newUsrRes,
    );
    expect(newUsrRes.statusCode).toBe(201);
    const addedUserId = (newUsrRes.body.data as { id: string }).id;

    const delUsrRes = createMockResponse();
    await delUserH({ params: { id: addedUserId }, user: admin }, delUsrRes);
    expect(delUsrRes.statusCode).toBe(200);

    const addPayRes = createMockResponse();
    await addPayH(
      {
        body: {
          subscriberId: student.id,
          planCode: "NEET_UG_PRO",
          amountInr: 3999,
          paymentMethod: "INVOICE",
        },
        user: admin,
      },
      addPayRes,
    );
    expect(addPayRes.statusCode).toBe(201);
    const payId = (addPayRes.body.data as { id: string }).id;

    const delPayRes = createMockResponse();
    await delPayH({ params: { id: payId }, user: admin }, delPayRes);
    expect(delPayRes.statusCode).toBe(200);

    const delInstRes = createMockResponse();
    await delInstH({ params: { id: "inst-apex-medical" }, user: admin }, delInstRes);
    expect(delInstRes.statusCode).toBe(200);

    // Polls & Community Reply Delete
    const commRouter = createCommunicationRouter(
      new CommunicationService(new InMemoryCommunicationRepository()),
    );
    const createPollH = getRouteHandler(commRouter as never, "/polls", "post");
    const votePollH = getRouteHandler(commRouter as never, "/polls/:pollId/vote", "post");
    const delPollH = getRouteHandler(commRouter as never, "/polls/:pollId", "delete");
    const replyH = getRouteHandler(commRouter as never, "/community/posts/:postId/replies", "post");
    const delReplyH = getRouteHandler(
      commRouter as never,
      "/community/posts/:postId/replies/:replyId",
      "delete",
    );

    const pollRes = createMockResponse();
    await createPollH(
      {
        body: {
          question: "Preferred NCERT Revision Workshop Day?",
          examTrack: "NEET_UG",
          options: ["Saturday Morning", "Sunday Evening"],
        },
        user: admin,
      },
      pollRes,
    );
    expect(pollRes.statusCode).toBe(201);
    const createdPoll = pollRes.body.data as { id: string; options: Array<{ id: string }> };

    const voteRes = createMockResponse();
    await votePollH(
      {
        params: { pollId: createdPoll.id },
        body: { optionId: createdPoll.options[0].id },
        user: student,
      },
      voteRes,
    );
    expect(voteRes.statusCode).toBe(200);
    expect((voteRes.body.data as { totalVotes: number }).totalVotes).toBe(1);

    const delPollRes = createMockResponse();
    await delPollH({ params: { pollId: createdPoll.id }, user: admin }, delPollRes);
    expect(delPollRes.statusCode).toBe(200);

    const addRepRes = createMockResponse();
    await replyH(
      {
        params: { postId: "post-admin-helpdesk-01" },
        body: { body: "Please enroll me in Evening Alpha Batch." },
        user: student,
      },
      addRepRes,
    );
    expect(addRepRes.statusCode).toBe(201);
    const replyId = (addRepRes.body.data as { id: string }).id;

    // Faculty cannot delete student chat reply; Admin can
    const facDelRep = createMockResponse();
    await delReplyH(
      { params: { postId: "post-admin-helpdesk-01", replyId }, user: faculty },
      facDelRep,
    );
    expect(facDelRep.statusCode).toBe(403);

    const admDelRep = createMockResponse();
    await delReplyH(
      { params: { postId: "post-admin-helpdesk-01", replyId }, user: admin },
      admDelRep,
    );
    expect(admDelRep.statusCode).toBe(200);
  });
});
