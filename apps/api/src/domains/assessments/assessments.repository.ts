import crypto from "crypto";
import { ExamTrackCode, AssessmentResultDto } from "@MedPrep/api-contracts";
import { AttemptStatus } from "@MedPrep/database";
import { SEED_ASSESSMENTS, SeedAssessment, SeedQuestion } from "./assessments.seed";
import {
  QuestionAuthoringRepository,
  getQuestionAuthoringRepository,
} from "../content-bank/question-authoring.repository";

export interface AttemptAnswerRecord {
  questionVersionId: string;
  selectedOptionIds: string[];
  isMarkedForReview: boolean;
  savedAt: string;
}

export interface AssessmentAttemptRecord {
  id: string;
  assessmentId: string;
  profileId: string;
  examTrack: ExamTrackCode;
  examYear: number;
  status: AttemptStatus;
  startedAt: string;
  serverDeadlineAt: string;
  submittedAt: string | null;
  answers: Map<string, AttemptAnswerRecord>;
  result: AssessmentResultDto | null;
}

export interface AssessmentsRepository {
  listAssessments(examTrack?: ExamTrackCode): Promise<SeedAssessment[]>;
  getAssessmentById(assessmentId: string): Promise<SeedAssessment | null>;
  createAssessment(assessment: SeedAssessment): Promise<SeedAssessment>;
  deleteAssessment(assessmentId: string): Promise<boolean>;
  createAttempt(
    profileId: string,
    assessment: SeedAssessment,
    nowMs?: number,
  ): Promise<AssessmentAttemptRecord>;
  findActiveAttempt(
    profileId: string,
    assessmentId: string,
    nowMs?: number,
  ): Promise<AssessmentAttemptRecord | null>;
  getAttemptById(attemptId: string): Promise<AssessmentAttemptRecord | null>;
  saveAnswer(
    attemptId: string,
    questionVersionId: string,
    selectedOptionIds: string[],
    isMarkedForReview: boolean,
  ): Promise<AttemptAnswerRecord>;
  finalizeAttempt(
    attemptId: string,
    status: AttemptStatus,
    submittedAt: string,
    result: AssessmentResultDto,
  ): Promise<AssessmentAttemptRecord>;
  listFinalizedAttemptsByUser(
    profileId: string,
    examTrack?: ExamTrackCode,
  ): Promise<AssessmentAttemptRecord[]>;
  listFinalizedAttemptsByTrack(examTrack: ExamTrackCode): Promise<AssessmentAttemptRecord[]>;
}

export class InMemoryAssessmentsRepository implements AssessmentsRepository {
  private assessments = new Map<string, SeedAssessment>();
  private deletedAssessmentIds = new Set<string>();
  private attempts = new Map<string, AssessmentAttemptRecord>();

  constructor(
    private readonly questionBankRepo: QuestionAuthoringRepository = getQuestionAuthoringRepository(),
  ) {
    for (const a of SEED_ASSESSMENTS) {
      this.assessments.set(a.id, a);
    }
  }

  private async buildLiveQuestionBankAssessment(
    examTrack: ExamTrackCode,
  ): Promise<SeedAssessment | null> {
    const containers = await this.questionBankRepo.listContainers();
    const publishedQuestions: SeedQuestion[] = [];

    for (const container of containers) {
      const version = await this.questionBankRepo.getVersionById(container.current_version_id);
      if (!version || version.exam_track !== examTrack || version.review_status !== "PUBLISHED") {
        continue;
      }

      const [options, key] = await Promise.all([
        this.questionBankRepo.getOptionsByVersionId(version.id),
        this.questionBankRepo.getAnswerKeyByVersionId(version.id),
      ]);
      const acceptedIds = key?.accepted_option_ids?.length
        ? key.accepted_option_ids
        : options.filter((o) => o.is_correct).map((o) => o.id);

      if (options.length === 0 || acceptedIds.length === 0) {
        continue;
      }

      publishedQuestions.push({
        id: container.id,
        questionVersionId: version.id,
        sectionCode: version.section_code,
        syllabusNodeId: version.syllabus_node_id,
        syllabusNodeTitle: version.syllabus_node_title,
        questionNumber: publishedQuestions.length + 1,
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

    if (publishedQuestions.length === 0) {
      return null;
    }

    const isImat = examTrack === "IMAT";
    const sections = Array.from(new Set(publishedQuestions.map((q) => q.sectionCode)));

    return {
      id: isImat ? "assmt-qbank-imat" : "assmt-qbank-neet_ug",
      title: isImat
        ? "Faculty Question Bank — IMAT Live Practice Set"
        : "Faculty Question Bank — NEET-UG Live Practice Set",
      description: `Live cumulative test composed directly from ${publishedQuestions.length} published ${isImat ? "IMAT" : "NEET-UG"} Question Bank item(s).`,
      examTrack,
      examYear: 2026,
      assessmentType: "TOPIC_PRACTICE",
      durationMinutes: Math.max(10, publishedQuestions.length * 2),
      optionCount: isImat ? 5 : 4,
      markingSummary: isImat
        ? "+1.5 Correct / -0.4 Incorrect / 0 Unanswered"
        : "+4 Correct / -1 Incorrect / 0 Unanswered",
      sections,
      questions: publishedQuestions,
    };
  }

  async listAssessments(examTrack?: ExamTrackCode): Promise<SeedAssessment[]> {
    const all = Array.from(this.assessments.values());
    const tracks: ExamTrackCode[] = examTrack ? [examTrack] : ["NEET_UG", "IMAT"];
    const dynamicSets: SeedAssessment[] = [];

    for (const trk of tracks) {
      const qbSet = await this.buildLiveQuestionBankAssessment(trk);
      if (qbSet) {
        dynamicSets.push(qbSet);
      }
    }

    const combined = [...dynamicSets, ...all].filter((a) => !this.deletedAssessmentIds.has(a.id));
    if (examTrack) {
      return combined.filter((a) => a.examTrack === examTrack);
    }
    return combined;
  }

  async getAssessmentById(assessmentId: string): Promise<SeedAssessment | null> {
    if (this.deletedAssessmentIds.has(assessmentId)) {
      return null;
    }
    if (assessmentId === "assmt-qbank-neet_ug") {
      return this.buildLiveQuestionBankAssessment("NEET_UG");
    }
    if (assessmentId === "assmt-qbank-imat") {
      return this.buildLiveQuestionBankAssessment("IMAT");
    }
    return this.assessments.get(assessmentId) || null;
  }

  async createAssessment(assessment: SeedAssessment): Promise<SeedAssessment> {
    this.deletedAssessmentIds.delete(assessment.id);
    this.assessments.set(assessment.id, assessment);
    return assessment;
  }

  async deleteAssessment(assessmentId: string): Promise<boolean> {
    const existed =
      this.assessments.delete(assessmentId) ||
      assessmentId === "assmt-qbank-neet_ug" ||
      assessmentId === "assmt-qbank-imat";
    if (existed) {
      this.deletedAssessmentIds.add(assessmentId);
    }
    return existed;
  }

  async createAttempt(
    profileId: string,
    assessment: SeedAssessment,
    nowMs = Date.now(),
  ): Promise<AssessmentAttemptRecord> {
    const id = crypto.randomUUID();
    const startedAt = new Date(nowMs).toISOString();
    const serverDeadlineAt = new Date(nowMs + assessment.durationMinutes * 60 * 1000).toISOString();

    const record: AssessmentAttemptRecord = {
      id,
      assessmentId: assessment.id,
      profileId,
      examTrack: assessment.examTrack,
      examYear: assessment.examYear,
      status: "IN_PROGRESS",
      startedAt,
      serverDeadlineAt,
      submittedAt: null,
      answers: new Map(),
      result: null,
    };

    this.attempts.set(id, record);
    return record;
  }

  async getAttemptById(attemptId: string): Promise<AssessmentAttemptRecord | null> {
    return this.attempts.get(attemptId) || null;
  }

  async findActiveAttempt(
    profileId: string,
    assessmentId: string,
    nowMs = Date.now(),
  ): Promise<AssessmentAttemptRecord | null> {
    for (const attempt of this.attempts.values()) {
      if (
        attempt.profileId === profileId &&
        attempt.assessmentId === assessmentId &&
        attempt.status === "IN_PROGRESS" &&
        new Date(attempt.serverDeadlineAt).getTime() > nowMs
      ) {
        return attempt;
      }
    }
    return null;
  }

  async saveAnswer(
    attemptId: string,
    questionVersionId: string,
    selectedOptionIds: string[],
    isMarkedForReview: boolean,
  ): Promise<AttemptAnswerRecord> {
    const attempt = this.attempts.get(attemptId);
    if (!attempt) {
      throw new Error(`Attempt not found: ${attemptId}`);
    }

    const answer: AttemptAnswerRecord = {
      questionVersionId,
      selectedOptionIds: [...selectedOptionIds],
      isMarkedForReview,
      savedAt: new Date().toISOString(),
    };
    attempt.answers.set(questionVersionId, answer);
    return answer;
  }

  async finalizeAttempt(
    attemptId: string,
    status: AttemptStatus,
    submittedAt: string,
    result: AssessmentResultDto,
  ): Promise<AssessmentAttemptRecord> {
    const attempt = this.attempts.get(attemptId);
    if (!attempt) {
      throw new Error(`Attempt not found: ${attemptId}`);
    }

    attempt.status = status;
    attempt.submittedAt = submittedAt;
    attempt.result = result;
    return attempt;
  }

  async listFinalizedAttemptsByUser(
    profileId: string,
    examTrack?: ExamTrackCode,
  ): Promise<AssessmentAttemptRecord[]> {
    const matches: AssessmentAttemptRecord[] = [];
    for (const attempt of this.attempts.values()) {
      if (attempt.profileId !== profileId || !attempt.result || attempt.status === "IN_PROGRESS") {
        continue;
      }
      if (examTrack && attempt.examTrack !== examTrack) {
        continue;
      }
      matches.push(attempt);
    }
    return matches.sort(
      (a, b) =>
        new Date(a.submittedAt || a.startedAt).getTime() -
        new Date(b.submittedAt || b.startedAt).getTime(),
    );
  }

  async listFinalizedAttemptsByTrack(examTrack: ExamTrackCode): Promise<AssessmentAttemptRecord[]> {
    const matches: AssessmentAttemptRecord[] = [];
    for (const attempt of this.attempts.values()) {
      if (!attempt.result || attempt.status === "IN_PROGRESS") {
        continue;
      }
      if (attempt.examTrack === examTrack) {
        matches.push(attempt);
      }
    }
    return matches;
  }
}

let sharedInMemoryAssessmentsRepo: InMemoryAssessmentsRepository | null = null;

export function getAssessmentsRepository(): AssessmentsRepository {
  if (!sharedInMemoryAssessmentsRepo) {
    sharedInMemoryAssessmentsRepo = new InMemoryAssessmentsRepository();
  }
  return sharedInMemoryAssessmentsRepo;
}
