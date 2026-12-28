import {
  BulkQuestionAuthoringInput,
  BulkQuestionAuthoringResultDto,
  BulkQuestionVersionReviewInput,
  CreateQuestionVersionInput,
  ExamTrackCode,
  QuestionAuthoringInput,
  QuestionContainerDto,
  QuestionReviewStatus,
  QuestionVersionDto,
  QuestionVersionReviewInput,
  validateTrackOptionRules,
} from "@MedPrep/api-contracts";
import { AuthenticatedUser } from "../../middleware/authenticate";
import {
  QuestionAuthoringRepository,
  QuestionVersionRecord,
  getQuestionAuthoringRepository,
} from "./question-authoring.repository";

export class QuestionBankForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QuestionBankForbiddenError";
  }
}

export class QuestionBankNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QuestionBankNotFoundError";
  }
}

export class QuestionBankValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "QuestionBankValidationError";
  }
}

export class QuestionAuthoringService {
  constructor(
    private readonly repository: QuestionAuthoringRepository = getQuestionAuthoringRepository(),
  ) {}

  async listQuestions(
    user: AuthenticatedUser,
    filters: { examTrack?: ExamTrackCode; status?: QuestionReviewStatus } = {},
  ): Promise<QuestionContainerDto[]> {
    this.assertAuthorizedFacultyOrAdmin(user);

    const containers = await this.repository.listContainers();
    const results: QuestionContainerDto[] = [];

    for (const c of containers) {
      if (
        user.role !== "PLATFORM_ADMIN" &&
        c.content_scope === "INSTITUTION" &&
        c.institution_id !== user.institutionId
      ) {
        continue;
      }

      const currentVersion = await this.repository.getVersionById(c.current_version_id);
      if (!currentVersion) continue;
      if (filters.examTrack && currentVersion.exam_track !== filters.examTrack) continue;
      if (filters.status && currentVersion.review_status !== filters.status) continue;

      const versions = await this.repository.listVersionsByQuestionId(c.id);
      const versionDto = await this.buildVersionDto(currentVersion);

      results.push({
        id: c.id,
        contentScope: c.content_scope,
        institutionId: c.institution_id,
        currentVersionId: c.current_version_id,
        currentVersion: versionDto,
        versionsCount: versions.length,
        createdBy: c.created_by,
        createdAt: c.created_at,
      });
    }

    return results;
  }

  async getQuestionVersions(
    user: AuthenticatedUser,
    questionId: string,
  ): Promise<QuestionVersionDto[]> {
    this.assertAuthorizedFacultyOrAdmin(user);

    const container = await this.repository.getContainerById(questionId);
    if (!container) {
      throw new QuestionBankNotFoundError(`Question container not found: ${questionId}`);
    }
    this.assertTenantAccess(user, container.content_scope, container.institution_id);

    const versions = await this.repository.listVersionsByQuestionId(questionId);
    return Promise.all(versions.map((v) => this.buildVersionDto(v)));
  }

  async createQuestion(
    user: AuthenticatedUser,
    input: QuestionAuthoringInput,
  ): Promise<QuestionContainerDto> {
    this.assertAuthorizedFacultyOrAdmin(user);

    const ruleError = validateTrackOptionRules(input);
    if (ruleError) {
      throw new QuestionBankValidationError(ruleError);
    }

    const contentScope =
      user.role === "PLATFORM_ADMIN" && input.contentScope === "PLATFORM"
        ? "PLATFORM"
        : "INSTITUTION";
    const institutionId =
      contentScope === "INSTITUTION" ? user.institutionId || "inst-apex-medical" : null;

    const { container, version } = await this.repository.createQuestionWithVersion({
      contentScope,
      institutionId,
      examTrack: input.examTrack,
      examVersionId:
        input.examVersionId || (input.examTrack === "IMAT" ? "ver-imat-2026" : "ver-neet-2026"),
      sectionCode: input.sectionCode,
      syllabusNodeId: input.syllabusNodeId ?? null,
      syllabusNodeTitle: input.syllabusNodeTitle ?? null,
      questionType: input.questionType,
      questionText: input.questionText,
      difficulty: input.difficulty,
      options: input.options,
      correctOptionKey: input.correctOptionKey,
      explanation: input.explanation,
      sourceReference: input.sourceReference ?? null,
      diagramDataUrl: input.diagramDataUrl ?? null,
      diagramAltText: input.diagramAltText ?? null,
      createdBy: user.id,
    });

    const versionDto = await this.buildVersionDto(version);
    return {
      id: container.id,
      contentScope: container.content_scope,
      institutionId: container.institution_id,
      currentVersionId: container.current_version_id,
      currentVersion: versionDto,
      versionsCount: 1,
      createdBy: container.created_by,
      createdAt: container.created_at,
    };
  }

  async createNewVersion(
    user: AuthenticatedUser,
    questionId: string,
    input: CreateQuestionVersionInput,
  ): Promise<QuestionVersionDto> {
    this.assertAuthorizedFacultyOrAdmin(user);

    const container = await this.repository.getContainerById(questionId);
    if (!container) {
      throw new QuestionBankNotFoundError(`Question container not found: ${questionId}`);
    }
    this.assertTenantAccess(user, container.content_scope, container.institution_id);

    const ruleError = validateTrackOptionRules(input);
    if (ruleError) {
      throw new QuestionBankValidationError(ruleError);
    }

    const newVersion = await this.repository.addVersionToQuestion(questionId, {
      examTrack: input.examTrack,
      examVersionId:
        input.examVersionId || (input.examTrack === "IMAT" ? "ver-imat-2026" : "ver-neet-2026"),
      sectionCode: input.sectionCode,
      syllabusNodeId: input.syllabusNodeId ?? null,
      syllabusNodeTitle: input.syllabusNodeTitle ?? null,
      questionType: input.questionType,
      questionText: input.questionText,
      difficulty: input.difficulty,
      options: input.options,
      correctOptionKey: input.correctOptionKey,
      explanation: input.explanation,
      sourceReference: input.sourceReference ?? null,
      diagramDataUrl: input.diagramDataUrl ?? null,
      diagramAltText: input.diagramAltText ?? null,
      createdBy: user.id,
    });

    return this.buildVersionDto(newVersion);
  }

  async reviewQuestionVersion(
    user: AuthenticatedUser,
    versionId: string,
    input: QuestionVersionReviewInput,
  ): Promise<QuestionVersionDto> {
    this.assertAuthorizedFacultyOrAdmin(user);

    const version = await this.repository.getVersionById(versionId);
    if (!version) {
      throw new QuestionBankNotFoundError(`Question version not found: ${versionId}`);
    }

    const container = await this.repository.getContainerById(version.question_id);
    if (container) {
      this.assertTenantAccess(user, container.content_scope, container.institution_id);
    }

    const statusMap: Record<QuestionVersionReviewInput["decision"], QuestionReviewStatus> = {
      SUBMIT_FOR_REVIEW: "IN_REVIEW",
      APPROVE: "APPROVED",
      REJECT: "REJECTED",
      PUBLISH: "PUBLISHED",
    };

    const updated = await this.repository.updateVersionReviewStatus(
      versionId,
      statusMap[input.decision],
      user.id,
      input.comments ?? null,
    );

    return this.buildVersionDto(updated);
  }

  async createQuestionsBulk(
    user: AuthenticatedUser,
    input: BulkQuestionAuthoringInput,
  ): Promise<BulkQuestionAuthoringResultDto> {
    this.assertAuthorizedFacultyOrAdmin(user);
    if (input.questions.length < 1 || input.questions.length > 50) {
      throw new QuestionBankValidationError(
        "Bulk question creation supports 1 to 50 questions at once.",
      );
    }

    const requestedPublish =
      input.publishCount === undefined
        ? input.questions.length
        : Math.max(0, Math.min(input.questions.length, input.publishCount));

    const items: QuestionContainerDto[] = [];
    let publishedCount = 0;

    for (let i = 0; i < input.questions.length; i++) {
      const created = await this.createQuestion(user, input.questions[i]);
      if (i < requestedPublish) {
        const publishedVersion = await this.reviewQuestionVersion(user, created.currentVersion.id, {
          decision: "PUBLISH",
        });
        items.push({ ...created, currentVersion: publishedVersion });
        publishedCount++;
      } else {
        items.push(created);
      }
    }

    return {
      createdCount: items.length,
      publishedCount,
      draftCount: items.length - publishedCount,
      items,
    };
  }

  async bulkReviewQuestionVersions(
    user: AuthenticatedUser,
    input: BulkQuestionVersionReviewInput,
  ): Promise<QuestionVersionDto[]> {
    this.assertAuthorizedFacultyOrAdmin(user);
    const updated: QuestionVersionDto[] = [];
    for (const versionId of input.versionIds) {
      const next = await this.reviewQuestionVersion(user, versionId, {
        decision: input.decision,
        comments: input.comments,
      });
      updated.push(next);
    }
    return updated;
  }

  private assertAuthorizedFacultyOrAdmin(user: AuthenticatedUser): void {
    const allowed = ["FACULTY", "ACADEMIC_REVIEWER", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"];
    if (!allowed.includes(user.role)) {
      throw new QuestionBankForbiddenError(
        "Access denied: Only faculty and academic administrators can access confidential question bank endpoints.",
      );
    }
  }

  private assertTenantAccess(
    user: AuthenticatedUser,
    scope: "PLATFORM" | "INSTITUTION",
    institutionId: string | null,
  ): void {
    if (user.role === "PLATFORM_ADMIN" || scope === "PLATFORM") {
      return;
    }
    if (institutionId && institutionId !== user.institutionId) {
      throw new QuestionBankForbiddenError(
        "Cross-institution question bank modification is forbidden.",
      );
    }
  }

  private async buildVersionDto(v: QuestionVersionRecord): Promise<QuestionVersionDto> {
    const [options, key] = await Promise.all([
      this.repository.getOptionsByVersionId(v.id),
      this.repository.getAnswerKeyByVersionId(v.id),
    ]);

    return {
      id: v.id,
      questionId: v.question_id,
      versionNumber: v.version_number,
      examTrack: v.exam_track,
      examVersionId: v.exam_version_id,
      sectionCode: v.section_code,
      syllabusNodeId: v.syllabus_node_id,
      syllabusNodeTitle: v.syllabus_node_title,
      questionType: v.question_type,
      questionText: v.question_text,
      difficulty: v.difficulty,
      options: options.map((o) => ({
        id: o.id,
        optionKey: o.option_key,
        optionText: o.option_text,
        displayOrder: o.display_order,
        isCorrect: o.is_correct,
      })),
      correctOptionKey: key?.correct_option_key || "A",
      explanation: v.explanation,
      sourceReference: v.source_reference,
      diagramDataUrl: v.diagram_storage_path,
      diagramAltText: v.diagram_alt_text,
      reviewStatus: v.review_status,
      reviewComments: v.review_comments,
      createdBy: v.created_by,
      reviewedBy: v.reviewed_by,
      approvedAt: v.approved_at,
      createdAt: v.created_at,
    };
  }
}
