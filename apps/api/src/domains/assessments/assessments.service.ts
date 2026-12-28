import crypto from "crypto";
import {
  AssessmentAttemptDto,
  AssessmentQuestionSolutionDto,
  AssessmentResultDto,
  AssessmentSummaryDto,
  AutosaveAnswerBodyInput,
  CreateAssessmentInput,
  ExamTrackCode,
  SectionScoreBreakdownDto,
} from "@MedPrep/api-contracts";
import { getScoringStrategy, QuestionAttempt } from "@MedPrep/exam-engine";
import { AuthenticatedUser } from "../../middleware/authenticate";
import {
  QuestionAuthoringRepository,
  getQuestionAuthoringRepository,
} from "../content-bank/question-authoring.repository";
import {
  AssessmentsRepository,
  AttemptAnswerRecord,
  getAssessmentsRepository,
} from "./assessments.repository";
import { SeedQuestion } from "./assessments.seed";

export class AssessmentNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AssessmentNotFoundError";
  }
}

export class AssessmentForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AssessmentForbiddenError";
  }
}

export class AssessmentStateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AssessmentStateError";
  }
}

export class AssessmentDeadlineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AssessmentDeadlineError";
  }
}

const SUBMISSION_GRACE_WINDOW_MS = 30_000;

export class AssessmentsService {
  private readonly inFlightSubmissions = new Map<string, Promise<AssessmentResultDto>>();

  constructor(
    private readonly repository: AssessmentsRepository = getAssessmentsRepository(),
    private readonly questionBankRepo: QuestionAuthoringRepository = getQuestionAuthoringRepository(),
  ) {}

  async createAssessmentFromQuestionBank(
    user: AuthenticatedUser,
    input: CreateAssessmentInput,
  ): Promise<AssessmentSummaryDto> {
    const allowedRoles = ["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"];
    if (!allowedRoles.includes(user.role)) {
      throw new AssessmentForbiddenError(
        "Only faculty and administrators can publish new assessments.",
      );
    }

    const questions: SeedQuestion[] = [];
    for (const versionId of input.questionVersionIds) {
      const version = await this.questionBankRepo.getVersionById(versionId);
      if (!version) {
        throw new AssessmentNotFoundError(`Question version not found: ${versionId}`);
      }
      if (version.exam_track !== input.examTrack) {
        throw new AssessmentStateError(
          `Track isolation violation: cannot add ${version.exam_track} question to ${input.examTrack} assessment.`,
        );
      }
      if (version.review_status !== "PUBLISHED") {
        throw new AssessmentStateError(
          `Question version ${versionId} must be PUBLISHED before inclusion in an assessment.`,
        );
      }

      const [options, key] = await Promise.all([
        this.questionBankRepo.getOptionsByVersionId(version.id),
        this.questionBankRepo.getAnswerKeyByVersionId(version.id),
      ]);
      const acceptedIds = key?.accepted_option_ids?.length
        ? key.accepted_option_ids
        : options.filter((o) => o.is_correct).map((o) => o.id);

      questions.push({
        id: version.question_id,
        questionVersionId: version.id,
        sectionCode: version.section_code,
        syllabusNodeId: version.syllabus_node_id,
        syllabusNodeTitle: version.syllabus_node_title,
        questionNumber: questions.length + 1,
        stem: version.question_text,
        options: options.map((o) => ({
          id: o.id,
          optionKey: o.option_key,
          text: o.option_text,
        })),
        correctOptionIds: acceptedIds,
        adjudicationStatus: key?.resolution_type || "STANDARD",
        explanation: version.explanation,
      });
    }

    const isImat = input.examTrack === "IMAT";
    const correctMarkPerQ = isImat ? 1.5 : 4;
    const sections = Array.from(new Set(questions.map((q) => q.sectionCode)));

    const created = await this.repository.createAssessment({
      id: `assmt-custom-${crypto.randomUUID().slice(0, 8)}`,
      title: input.title,
      description:
        input.description ||
        `Faculty-authored ${input.examTrack} evaluation containing ${questions.length} Question Bank items.`,
      examTrack: input.examTrack,
      examYear: input.examYear,
      assessmentType: input.assessmentType,
      durationMinutes: input.durationMinutes,
      optionCount: isImat ? 5 : 4,
      markingSummary: isImat
        ? "+1.5 Correct / -0.4 Incorrect / 0 Unanswered"
        : "+4 Correct / -1 Incorrect / 0 Unanswered",
      sections,
      questions,
    });

    return {
      id: created.id,
      title: created.title,
      description: created.description,
      examTrack: created.examTrack,
      examYear: created.examYear,
      assessmentType: created.assessmentType,
      questionCount: created.questions.length,
      durationMinutes: created.durationMinutes,
      maxMarks: Number((created.questions.length * correctMarkPerQ).toFixed(2)),
      optionCount: created.optionCount,
      markingSummary: created.markingSummary,
      sections: created.sections,
    };
  }

  async deleteAssessment(
    user: AuthenticatedUser,
    assessmentId: string,
  ): Promise<{ deleted: true }> {
    const allowedRoles = ["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"];
    if (!allowedRoles.includes(user.role)) {
      throw new AssessmentForbiddenError("Only faculty and administrators can delete assessments.");
    }

    const existing = await this.repository.getAssessmentById(assessmentId);
    if (!existing) {
      throw new AssessmentNotFoundError(`Assessment not found: ${assessmentId}`);
    }

    await this.repository.deleteAssessment(assessmentId);
    return { deleted: true };
  }

  async listAssessments(examTrack?: ExamTrackCode): Promise<AssessmentSummaryDto[]> {
    const items = await this.repository.listAssessments(examTrack);
    return items.map((a) => {
      const correctMarkPerQ = a.examTrack === "IMAT" ? 1.5 : 4;
      const maxMarks = Number((a.questions.length * correctMarkPerQ).toFixed(2));
      return {
        id: a.id,
        title: a.title,
        description: a.description,
        examTrack: a.examTrack,
        examYear: a.examYear,
        assessmentType: a.assessmentType,
        questionCount: a.questions.length,
        durationMinutes: a.durationMinutes,
        maxMarks,
        optionCount: a.optionCount,
        markingSummary: a.markingSummary,
        sections: a.sections,
      };
    });
  }

  async startAttempt(
    userId: string,
    assessmentId: string,
    nowMs = Date.now(),
  ): Promise<AssessmentAttemptDto> {
    const assessment = await this.repository.getAssessmentById(assessmentId);
    if (!assessment) {
      throw new AssessmentNotFoundError(`Assessment not found: ${assessmentId}`);
    }

    const active = await this.repository.findActiveAttempt(userId, assessmentId, nowMs);
    const attempt = active || (await this.repository.createAttempt(userId, assessment, nowMs));

    return this.toAttemptDto(attempt, assessment);
  }

  async getAttempt(userId: string, attemptId: string): Promise<AssessmentAttemptDto> {
    const attempt = await this.repository.getAttemptById(attemptId);
    if (!attempt) {
      throw new AssessmentNotFoundError(`Attempt not found: ${attemptId}`);
    }
    if (attempt.profileId !== userId) {
      throw new AssessmentForbiddenError("Access denied: Attempt belongs to another student.");
    }

    const assessment = await this.repository.getAssessmentById(attempt.assessmentId);
    if (!assessment) {
      throw new AssessmentNotFoundError(`Assessment not found: ${attempt.assessmentId}`);
    }

    return this.toAttemptDto(attempt, assessment);
  }

  private toAttemptDto(
    attempt: {
      id: string;
      startedAt: string;
      serverDeadlineAt: string;
      answers: Map<string, AttemptAnswerRecord>;
    },
    assessment: {
      id: string;
      title: string;
      examTrack: ExamTrackCode;
      examYear: number;
      optionCount: 4 | 5;
      durationMinutes: number;
      questions: SeedQuestion[];
    },
  ): AssessmentAttemptDto {
    const savedAnswers: NonNullable<AssessmentAttemptDto["savedAnswers"]> = {};
    for (const [qVerId, rec] of attempt.answers.entries()) {
      savedAnswers[qVerId] = {
        selectedOptionIds: [...rec.selectedOptionIds],
        isMarkedForReview: rec.isMarkedForReview,
      };
    }

    // Strip correctOptionIds & explanation completely during active attempt!
    return {
      attemptId: attempt.id,
      assessmentId: assessment.id,
      title: assessment.title,
      examTrack: assessment.examTrack,
      examYear: assessment.examYear,
      optionCount: assessment.optionCount,
      totalQuestions: assessment.questions.length,
      durationMinutes: assessment.durationMinutes,
      startedAt: attempt.startedAt,
      serverDeadlineAt: attempt.serverDeadlineAt,
      questions: assessment.questions.map((q) => ({
        id: q.id,
        questionVersionId: q.questionVersionId,
        sectionCode: q.sectionCode,
        syllabusNodeId: q.syllabusNodeId ?? null,
        syllabusNodeTitle: q.syllabusNodeTitle ?? null,
        questionNumber: q.questionNumber,
        stem: q.stem,
        options: q.options.map((o) => ({
          id: o.id,
          optionKey: o.optionKey,
          text: o.text,
        })),
      })),
      ...(Object.keys(savedAnswers).length > 0 ? { savedAnswers } : {}),
    };
  }

  async autosaveAnswer(
    userId: string,
    attemptId: string,
    input: AutosaveAnswerBodyInput,
    nowMs = Date.now(),
  ): Promise<AttemptAnswerRecord> {
    const attempt = await this.repository.getAttemptById(attemptId);
    if (!attempt) {
      throw new AssessmentNotFoundError(`Attempt not found: ${attemptId}`);
    }
    if (attempt.profileId !== userId) {
      throw new AssessmentForbiddenError("Access denied: Attempt belongs to another student.");
    }
    if (attempt.status !== "IN_PROGRESS") {
      throw new AssessmentStateError("Cannot modify answers after assessment submission.");
    }

    const deadlineMs = new Date(attempt.serverDeadlineAt).getTime();
    if (nowMs > deadlineMs) {
      throw new AssessmentStateError("Server deadline exceeded; answers can no longer be saved.");
    }

    const assessment = await this.repository.getAssessmentById(attempt.assessmentId);
    const question = assessment?.questions.find(
      (q) => q.questionVersionId === input.questionVersionId,
    );
    if (!question) {
      throw new AssessmentNotFoundError(
        `Question version ${input.questionVersionId} does not belong to this assessment.`,
      );
    }

    return this.repository.saveAnswer(
      attemptId,
      input.questionVersionId,
      input.selectedOptionIds,
      input.isMarkedForReview,
    );
  }

  async submitAttempt(
    userId: string,
    attemptId: string,
    nowMs = Date.now(),
  ): Promise<AssessmentResultDto> {
    const existingPromise = this.inFlightSubmissions.get(attemptId);
    if (existingPromise) {
      const attempt = await this.repository.getAttemptById(attemptId);
      if (attempt && attempt.profileId !== userId) {
        throw new AssessmentForbiddenError("Access denied: Attempt belongs to another student.");
      }
      return existingPromise;
    }

    const work = this.executeSubmitAttempt(userId, attemptId, nowMs);
    this.inFlightSubmissions.set(attemptId, work);
    try {
      return await work;
    } finally {
      this.inFlightSubmissions.delete(attemptId);
    }
  }

  private async executeSubmitAttempt(
    userId: string,
    attemptId: string,
    nowMs: number,
  ): Promise<AssessmentResultDto> {
    const attempt = await this.repository.getAttemptById(attemptId);
    if (!attempt) {
      throw new AssessmentNotFoundError(`Attempt not found: ${attemptId}`);
    }
    if (attempt.profileId !== userId) {
      throw new AssessmentForbiddenError("Access denied: Attempt belongs to another student.");
    }

    // Idempotent duplicate submission protection
    if (attempt.result && attempt.status !== "IN_PROGRESS") {
      return attempt.result;
    }

    const deadlineMs = new Date(attempt.serverDeadlineAt).getTime();
    if (nowMs > deadlineMs + SUBMISSION_GRACE_WINDOW_MS) {
      throw new AssessmentDeadlineError(
        "Server deadline grace period exceeded; manual submission rejected.",
      );
    }

    const assessment = await this.repository.getAssessmentById(attempt.assessmentId);
    if (!assessment) {
      throw new AssessmentNotFoundError(`Assessment not found: ${attempt.assessmentId}`);
    }

    const strategy = getScoringStrategy(assessment.examTrack, assessment.examYear);

    const questionAttempts: QuestionAttempt[] = assessment.questions.map((q) => {
      const saved = attempt.answers.get(q.questionVersionId);
      return {
        questionId: q.questionVersionId,
        sectionCode: q.sectionCode,
        selectedOptionIds: saved?.selectedOptionIds || [],
        correctOptionIds: q.correctOptionIds,
        adjudicationStatus: q.adjudicationStatus || "STANDARD",
      };
    });

    const scored = strategy.scoreAttempt(questionAttempts);
    const submittedAt = new Date(nowMs).toISOString();
    const isTimedOut = nowMs > new Date(attempt.serverDeadlineAt).getTime();

    const solutions: AssessmentQuestionSolutionDto[] = assessment.questions.map((q) => {
      const saved = attempt.answers.get(q.questionVersionId);
      const selected = saved?.selectedOptionIds || [];
      const singleScored = strategy.scoreAttempt([
        {
          questionId: q.questionVersionId,
          sectionCode: q.sectionCode,
          selectedOptionIds: selected,
          correctOptionIds: q.correctOptionIds,
          adjudicationStatus: q.adjudicationStatus || "STANDARD",
        },
      ]);

      const isUnanswered = singleScored.unansweredCount === 1;
      const isCorrect = singleScored.correctCount === 1;
      const marksAwarded = singleScored.rawScore;

      return {
        questionVersionId: q.questionVersionId,
        sectionCode: q.sectionCode,
        syllabusNodeId: q.syllabusNodeId ?? null,
        syllabusNodeTitle: q.syllabusNodeTitle ?? null,
        questionNumber: q.questionNumber,
        stem: q.stem,
        options: q.options,
        selectedOptionIds: selected,
        correctOptionIds: q.correctOptionIds,
        isCorrect,
        isUnanswered,
        marksAwarded,
        explanation: q.explanation,
      };
    });

    const sectionBreakdown: Record<string, SectionScoreBreakdownDto> = {};
    for (const [secKey, val] of Object.entries(scored.sectionBreakdown)) {
      sectionBreakdown[secKey] = {
        sectionCode: val.sectionCode,
        correctCount: val.correctCount,
        incorrectCount: val.incorrectCount,
        unansweredCount: val.unansweredCount,
        score: val.score,
        maxScore: val.maxScore,
      };
    }

    const correctMarkPerQ = assessment.examTrack === "IMAT" ? 1.5 : 4;
    const maxPossibleScore = Number((assessment.questions.length * correctMarkPerQ).toFixed(2));
    const percentage =
      maxPossibleScore > 0 ? Number(((scored.rawScore / maxPossibleScore) * 100).toFixed(1)) : 0;

    const result: AssessmentResultDto = {
      attemptId: attempt.id,
      assessmentId: assessment.id,
      title: assessment.title,
      examTrack: assessment.examTrack,
      examYear: assessment.examYear,
      rawScore: scored.rawScore,
      maxPossibleScore,
      percentage,
      accuracyPercentage: scored.accuracyPercentage,
      correctCount: scored.correctCount,
      incorrectCount: scored.incorrectCount,
      unansweredCount: scored.unansweredCount,
      scoringPolicyVersion: scored.scoringPolicyCode,
      submittedAt,
      sectionBreakdown,
      solutions,
    };

    await this.repository.finalizeAttempt(
      attempt.id,
      isTimedOut ? "TIMED_OUT" : "EVALUATED",
      submittedAt,
      result,
    );

    return result;
  }

  async getAttemptResult(userId: string, attemptId: string): Promise<AssessmentResultDto> {
    const attempt = await this.repository.getAttemptById(attemptId);
    if (!attempt) {
      throw new AssessmentNotFoundError(`Attempt not found: ${attemptId}`);
    }
    if (attempt.profileId !== userId) {
      throw new AssessmentForbiddenError("Access denied: Attempt belongs to another student.");
    }
    if (!attempt.result || attempt.status === "IN_PROGRESS") {
      throw new AssessmentForbiddenError(
        "Answer keys and results cannot be viewed before submitting the attempt.",
      );
    }
    return attempt.result;
  }
}
