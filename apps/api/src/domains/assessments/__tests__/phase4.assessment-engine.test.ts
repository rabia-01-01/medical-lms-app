import { describe, it, expect, beforeEach, vi } from "vitest";
import { NeetUg2026ScoringStrategy, Imat2026ScoringStrategy } from "@MedPrep/exam-engine";
import { InMemoryAssessmentsRepository } from "../assessments.repository";
import { AssessmentsService, AssessmentDeadlineError } from "../assessments.service";
import { createAssessmentsRouter } from "../assessments.routes";
import type { SeedAssessment } from "../assessments.seed";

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
  router: ReturnType<typeof createAssessmentsRouter>,
  path: string,
  method: "get" | "post" | "put",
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

describe("Phase 4: Unified Assessment Engine — Scoring Vectors, Recovery & Concurrency", () => {
  let repo: InMemoryAssessmentsRepository;
  let service: AssessmentsService;

  beforeEach(() => {
    repo = new InMemoryAssessmentsRepository();
    service = new AssessmentsService(repo);
  });

  it("validates official Phase 4 scoring vectors: NEET 26.0/40.0, NEET dropped +4, IMAT 7.8/15.0", () => {
    const neetStrategy = new NeetUg2026ScoringStrategy();

    // NEET ordinary: 7 correct (+28), 2 incorrect (-2), 1 unanswered (0) = 26.0 / 40.0
    const neetOrdinary = neetStrategy.scoreAttempt([
      ...Array.from({ length: 7 }, (_, i) => ({
        questionId: `nq-${i}`,
        sectionCode: "NEET_BIOLOGY",
        selectedOptionIds: ["opt-a"],
        correctOptionIds: ["opt-a"],
      })),
      ...Array.from({ length: 2 }, (_, i) => ({
        questionId: `nq-w-${i}`,
        sectionCode: "NEET_CHEMISTRY",
        selectedOptionIds: ["opt-b"],
        correctOptionIds: ["opt-a"],
      })),
      {
        questionId: "nq-u-0",
        sectionCode: "NEET_PHYSICS",
        selectedOptionIds: [],
        correctOptionIds: ["opt-a"],
      },
    ]);
    expect(neetOrdinary.rawScore).toBe(26.0);
    expect(neetOrdinary.correctCount).toBe(7);
    expect(neetOrdinary.incorrectCount).toBe(2);
    expect(neetOrdinary.unansweredCount).toBe(1);

    // NEET dropped question: +4.0 awarded to all candidates even if skipped or wrong
    const neetDropped = neetStrategy.scoreAttempt([
      {
        questionId: "nq-drop-unanswered",
        sectionCode: "NEET_PHYSICS",
        selectedOptionIds: [],
        correctOptionIds: ["opt-a"],
        adjudicationStatus: "INVALID_OR_DROPPED",
      },
      {
        questionId: "nq-drop-wrong",
        sectionCode: "NEET_PHYSICS",
        selectedOptionIds: ["opt-d"],
        correctOptionIds: ["opt-a"],
        adjudicationStatus: "INVALID_OR_DROPPED",
      },
    ]);
    expect(neetDropped.rawScore).toBe(8.0);

    // IMAT ordinary: 6 correct (+9.0), 3 incorrect (-1.2), 1 unanswered (0) = 7.8 / 15.0
    const imatStrategy = new Imat2026ScoringStrategy();
    const imatOrdinary = imatStrategy.scoreAttempt([
      ...Array.from({ length: 6 }, (_, i) => ({
        questionId: `iq-${i}`,
        sectionCode: "IMAT_BIO",
        selectedOptionIds: ["opt-c"],
        correctOptionIds: ["opt-c"],
      })),
      ...Array.from({ length: 3 }, (_, i) => ({
        questionId: `iq-w-${i}`,
        sectionCode: "IMAT_CHEM",
        selectedOptionIds: ["opt-e"],
        correctOptionIds: ["opt-a"],
      })),
      {
        questionId: "iq-u-0",
        sectionCode: "IMAT_LOGIC",
        selectedOptionIds: [],
        correctOptionIds: ["opt-b"],
      },
    ]);
    expect(imatOrdinary.rawScore).toBe(7.8);
    expect(imatOrdinary.correctCount).toBe(6);
    expect(imatOrdinary.incorrectCount).toBe(3);
    expect(imatOrdinary.unansweredCount).toBe(1);
  });

  it("supports browser refresh recovery via GET /attempts/:id without leaking answer keys", async () => {
    const startMs = 1_700_000_000_000;
    const router = createAssessmentsRouter(service);
    const getAttemptHandler = getRouteHandler(router, "/attempts/:id", "get");
    const student = { id: "usr-stu-recover", role: "STUDENT" as const, institutionId: null };

    const started = await service.startAttempt(student.id, "assmt-neet-bio-01", startMs);
    await service.autosaveAnswer(
      student.id,
      started.attemptId,
      {
        questionVersionId: "qv-neet-bio-1",
        selectedOptionIds: ["q-nb-1-b"],
        isMarkedForReview: true,
      },
      startMs + 5000,
    );

    // Calling startAttempt again before expiry resumes the same active session
    const resumedStart = await service.startAttempt(
      student.id,
      "assmt-neet-bio-01",
      startMs + 8000,
    );
    expect(resumedStart.attemptId).toBe(started.attemptId);
    expect(resumedStart.savedAnswers?.["qv-neet-bio-1"]).toEqual({
      selectedOptionIds: ["q-nb-1-b"],
      isMarkedForReview: true,
    });

    // Browser refresh hits GET /attempts/:id
    const res = createMockResponse();
    await getAttemptHandler({ params: { id: started.attemptId }, user: student }, res);
    expect(res.statusCode).toBe(200);
    const body = res.body.data as {
      attemptId: string;
      savedAnswers: Record<string, { selectedOptionIds: string[]; isMarkedForReview: boolean }>;
      questions: Array<Record<string, unknown>>;
    };
    expect(body.attemptId).toBe(started.attemptId);
    expect(body.savedAnswers["qv-neet-bio-1"].selectedOptionIds).toEqual(["q-nb-1-b"]);
    expect(body.questions[0].correctOptionIds).toBeUndefined();
    expect(body.questions[0].explanation).toBeUndefined();
  });

  it("accepts submission at exact deadline and rejects post-deadline submission with HTTP 403", async () => {
    const startMs = 1_700_000_000_000;
    const studentId = "usr-stu-deadline";
    const attemptA = await service.startAttempt(studentId, "assmt-neet-bio-01", startMs);
    const deadlineMs = new Date(attemptA.serverDeadlineAt).getTime();

    // Exact deadline submission succeeds
    const exactRes = await service.submitAttempt(studentId, attemptA.attemptId, deadlineMs);
    expect(exactRes.attemptId).toBe(attemptA.attemptId);

    // New assessment attempt past deadline + 30s grace -> rejected
    const customAssmt: SeedAssessment = {
      id: "assmt-deadline-test",
      title: "Deadline Enforcement Check",
      description: "Test",
      examTrack: "IMAT",
      examYear: 2026,
      assessmentType: "TOPIC_PRACTICE",
      durationMinutes: 10,
      optionCount: 5,
      markingSummary: "+1.5 / -0.4 / 0",
      sections: ["IMAT_BIO"],
      questions: [
        {
          id: "q-dl-1",
          questionVersionId: "qv-dl-1",
          sectionCode: "IMAT_BIO",
          questionNumber: 1,
          stem: "Sample IMAT Bio stem",
          options: [
            { id: "o1", optionKey: "A", text: "1" },
            { id: "o2", optionKey: "B", text: "2" },
            { id: "o3", optionKey: "C", text: "3" },
            { id: "o4", optionKey: "D", text: "4" },
            { id: "o5", optionKey: "E", text: "5" },
          ],
          correctOptionIds: ["o1"],
          explanation: "Option A is correct.",
        },
      ],
    };
    await repo.createAssessment(customAssmt);

    const attemptB = await service.startAttempt(studentId, customAssmt.id, startMs);
    const pastGraceMs = new Date(attemptB.serverDeadlineAt).getTime() + 31_000;

    await expect(service.submitAttempt(studentId, attemptB.attemptId, pastGraceMs)).rejects.toThrow(
      AssessmentDeadlineError,
    );
  });

  it("handles 5 concurrent submitAttempt calls idempotently with a single finalizeAttempt write", async () => {
    const startMs = 1_700_000_000_000;
    const studentId = "usr-stu-concurrent";
    const finalizeSpy = vi.spyOn(repo, "finalizeAttempt");

    const attempt = await service.startAttempt(studentId, "assmt-neet-bio-01", startMs);
    await service.autosaveAnswer(
      studentId,
      attempt.attemptId,
      {
        questionVersionId: "qv-neet-bio-1",
        selectedOptionIds: ["q-nb-1-b"],
        isMarkedForReview: false,
      },
      startMs + 1000,
    );

    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        service.submitAttempt(studentId, attempt.attemptId, startMs + 5000),
      ),
    );

    expect(finalizeSpy).toHaveBeenCalledTimes(1);
    for (const r of results) {
      expect(r.attemptId).toBe(attempt.attemptId);
      expect(r.rawScore).toBe(4);
    }
  });
});
