import { describe, it, expect, beforeEach } from "vitest";
import {
  AssessmentsService,
  AssessmentForbiddenError,
  AssessmentStateError,
} from "../assessments.service";
import { InMemoryAssessmentsRepository } from "../assessments.repository";

describe("AssessmentsService — Assessment Engine, Scoring & Confidentiality", () => {
  let service: AssessmentsService;

  beforeEach(() => {
    service = new AssessmentsService(new InMemoryAssessmentsRepository());
  });

  it("strictly segregates NEET-UG (4 options) and IMAT (5 options) assessment catalogs", async () => {
    const neetList = await service.listAssessments("NEET_UG");
    const imatList = await service.listAssessments("IMAT");

    expect(neetList.length).toBeGreaterThan(0);
    expect(imatList.length).toBeGreaterThan(0);
    expect(neetList.every((a) => a.examTrack === "NEET_UG" && a.optionCount === 4)).toBe(true);
    expect(imatList.every((a) => a.examTrack === "IMAT" && a.optionCount === 5)).toBe(true);
  });

  it("never exposes confidential answer keys or explanations during active attempts", async () => {
    const attempt = await service.startAttempt("usr-stu-01", "assmt-neet-practice-01");

    for (const q of attempt.questions) {
      expect(q.options).toHaveLength(4);
      expect((q as unknown as Record<string, unknown>).correctOptionIds).toBeUndefined();
      expect((q as unknown as Record<string, unknown>).explanation).toBeUndefined();
    }

    await expect(service.getAttemptResult("usr-stu-01", attempt.attemptId)).rejects.toThrow(
      AssessmentForbiddenError,
    );
  });

  it("evaluates NEET-UG attempt using official +4 / -1 / 0 scoring rules", async () => {
    const attempt = await service.startAttempt("usr-stu-01", "assmt-neet-bio-01");

    // Q1: q-nb-1-b is correct (+4)
    await service.autosaveAnswer("usr-stu-01", attempt.attemptId, {
      questionVersionId: "qv-neet-bio-1",
      selectedOptionIds: ["q-nb-1-b"],
      isMarkedForReview: false,
    });
    // Q2: q-nb-2-a is wrong (-1; correct is q-nb-2-c)
    await service.autosaveAnswer("usr-stu-01", attempt.attemptId, {
      questionVersionId: "qv-neet-bio-2",
      selectedOptionIds: ["q-nb-2-a"],
      isMarkedForReview: false,
    });

    const result = await service.submitAttempt("usr-stu-01", attempt.attemptId);

    expect(result.rawScore).toBe(3); // +4 - 1 = 3
    expect(result.maxPossibleScore).toBe(8);
    expect(result.correctCount).toBe(1);
    expect(result.incorrectCount).toBe(1);
    expect(result.unansweredCount).toBe(0);
    expect(result.solutions[0].explanation).toBeTruthy();

    // Duplicate submission is idempotent
    const duplicate = await service.submitAttempt("usr-stu-01", attempt.attemptId);
    expect(duplicate.rawScore).toBe(3);
  });

  it("evaluates IMAT attempt using official +1.5 / -0.4 / 0 scoring rules", async () => {
    const attempt = await service.startAttempt("usr-stu-02", "assmt-imat-sim-01");

    // 1 correct (+1.5): qv-imat-1 -> q-im-1-b
    await service.autosaveAnswer("usr-stu-02", attempt.attemptId, {
      questionVersionId: "qv-imat-1",
      selectedOptionIds: ["q-im-1-b"],
      isMarkedForReview: false,
    });
    // 1 wrong (-0.4): qv-imat-2 -> q-im-2-a
    await service.autosaveAnswer("usr-stu-02", attempt.attemptId, {
      questionVersionId: "qv-imat-2",
      selectedOptionIds: ["q-im-2-a"],
      isMarkedForReview: false,
    });
    // 3 unanswered (0)

    const result = await service.submitAttempt("usr-stu-02", attempt.attemptId);

    expect(result.rawScore).toBe(1.1); // 1.5 - 0.4 = 1.1
    expect(result.maxPossibleScore).toBe(7.5);
    expect(result.correctCount).toBe(1);
    expect(result.incorrectCount).toBe(1);
    expect(result.unansweredCount).toBe(3);
  });

  it("enforces ownership isolation and server deadline limits", async () => {
    const startMs = 1_700_000_000_000;
    const attempt = await service.startAttempt("usr-stu-owner", "assmt-neet-bio-01", startMs);

    // Another student cannot save answers or submit
    await expect(
      service.autosaveAnswer(
        "usr-stu-intruder",
        attempt.attemptId,
        {
          questionVersionId: "qv-neet-bio-1",
          selectedOptionIds: ["q-nb-1-b"],
          isMarkedForReview: false,
        },
        startMs + 1000,
      ),
    ).rejects.toThrow(AssessmentForbiddenError);

    // Past server deadline -> autosave rejected
    const pastDeadlineMs = new Date(attempt.serverDeadlineAt).getTime() + 5000;
    await expect(
      service.autosaveAnswer(
        "usr-stu-owner",
        attempt.attemptId,
        {
          questionVersionId: "qv-neet-bio-1",
          selectedOptionIds: ["q-nb-1-b"],
          isMarkedForReview: false,
        },
        pastDeadlineMs,
      ),
    ).rejects.toThrow(AssessmentStateError);
  });
});
