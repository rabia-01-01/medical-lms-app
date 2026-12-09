import crypto from "crypto";
import {
  ContentScope,
  DifficultyLevel,
  ExamTrackCode,
  OptionKey,
  QuestionReviewStatus,
  QuestionType,
} from "@MedPrep/api-contracts";
import { AdjudicationStatus } from "@MedPrep/database";

export interface QuestionContainerRecord {
  id: string;
  content_scope: ContentScope;
  institution_id: string | null;
  current_version_id: string;
  created_by: string;
  created_at: string;
  archived_at: string | null;
}

export interface QuestionVersionRecord {
  id: string;
  question_id: string;
  version_number: number;
  exam_track: ExamTrackCode;
  exam_version_id: string;
  section_code: string;
  syllabus_node_id: string | null;
  syllabus_node_title: string | null;
  question_type: QuestionType;
  question_text: string;
  difficulty: DifficultyLevel;
  explanation: string;
  diagram_storage_path: string | null;
  diagram_alt_text: string | null;
  source_reference: string | null;
  review_status: QuestionReviewStatus;
  review_comments: string | null;
  created_by: string;
  reviewed_by: string | null;
  approved_at: string | null;
  created_at: string;
}

export interface QuestionOptionRecord {
  id: string;
  question_version_id: string;
  option_key: OptionKey;
  option_text: string;
  display_order: number;
  is_correct: boolean;
}

export interface QuestionAnswerKeyRecord {
  question_version_id: string;
  accepted_option_ids: string[];
  correct_option_key: OptionKey;
  resolution_type: AdjudicationStatus;
  reviewed_by: string | null;
  updated_at: string;
}

export interface CreateQuestionBundleInput {
  contentScope: ContentScope;
  institutionId: string | null;
  examTrack: ExamTrackCode;
  examVersionId: string;
  sectionCode: string;
  syllabusNodeId: string | null;
  syllabusNodeTitle: string | null;
  questionType: QuestionType;
  questionText: string;
  difficulty: DifficultyLevel;
  options: Array<{ optionKey: OptionKey; optionText: string }>;
  correctOptionKey: OptionKey;
  explanation: string;
  sourceReference: string | null;
  diagramDataUrl: string | null;
  diagramAltText: string | null;
  createdBy: string;
}

export interface QuestionAuthoringRepository {
  listContainers(): Promise<QuestionContainerRecord[]>;
  getContainerById(questionId: string): Promise<QuestionContainerRecord | null>;
  listVersionsByQuestionId(questionId: string): Promise<QuestionVersionRecord[]>;
  getVersionById(versionId: string): Promise<QuestionVersionRecord | null>;
  getOptionsByVersionId(versionId: string): Promise<QuestionOptionRecord[]>;
  getAnswerKeyByVersionId(versionId: string): Promise<QuestionAnswerKeyRecord | null>;
  createQuestionWithVersion(
    input: CreateQuestionBundleInput,
  ): Promise<{ container: QuestionContainerRecord; version: QuestionVersionRecord }>;
  addVersionToQuestion(
    questionId: string,
    input: Omit<CreateQuestionBundleInput, "contentScope" | "institutionId">,
  ): Promise<QuestionVersionRecord>;
  updateVersionReviewStatus(
    versionId: string,
    status: QuestionReviewStatus,
    reviewerId: string,
    comments?: string | null,
  ): Promise<QuestionVersionRecord>;
}

export class InMemoryQuestionAuthoringRepository implements QuestionAuthoringRepository {
  private containers = new Map<string, QuestionContainerRecord>();
  private versions = new Map<string, QuestionVersionRecord>();
  private options = new Map<string, QuestionOptionRecord[]>();
  private answerKeys = new Map<string, QuestionAnswerKeyRecord>();

  constructor() {
    this.seedDefaults();
  }

  private seedDefaults(): void {
    const now = new Date().toISOString();

    const neetSeed = this.insertSeed({
      contentScope: "PLATFORM",
      institutionId: null,
      examTrack: "NEET_UG",
      examVersionId: "ver-neet-2026",
      sectionCode: "NEET_PHYSICS",
      syllabusNodeId: "neet-physics-u4",
      syllabusNodeTitle: "Work, Energy and Power",
      questionType: "SINGLE_SELECT_MCQ",
      questionText:
        "A body of mass 2 kg moves under a conservative force such that its velocity increases from 2 m/s to 4 m/s. What is the net work done on the body?",
      difficulty: "EASY",
      options: [
        { optionKey: "A", optionText: "4 J" },
        { optionKey: "B", optionText: "12 J" },
        { optionKey: "C", optionText: "16 J" },
        { optionKey: "D", optionText: "8 J" },
      ],
      correctOptionKey: "B",
      explanation:
        "By the Work-Energy Theorem, W_net = ΔK = 1/2 m(v² - u²) = 1/2 × 2 × (16 - 4) = 12 J.",
      sourceReference: "NCERT Class 11 Physics Ch. 6",
      diagramDataUrl: null,
      diagramAltText: null,
      createdBy: "usr-demo-faculty",
    });

    this.versions.get(neetSeed.version.id)!.review_status = "PUBLISHED";
    this.versions.get(neetSeed.version.id)!.approved_at = now;
    this.versions.get(neetSeed.version.id)!.reviewed_by = "usr-demo-admin";

    const imatSeed = this.insertSeed({
      contentScope: "PLATFORM",
      institutionId: null,
      examTrack: "IMAT",
      examVersionId: "ver-imat-2026",
      sectionCode: "IMAT_BIO",
      syllabusNodeId: "imat-biology-cell_biology",
      syllabusNodeTitle: "Cell biology",
      questionType: "SINGLE_SELECT_MCQ",
      questionText:
        "Which cellular organelle contains hydrolytic enzymes active at acidic pH (~4.8) maintained by an ATP-dependent proton pump in its membrane?",
      difficulty: "MEDIUM",
      options: [
        { optionKey: "A", optionText: "Peroxisome" },
        { optionKey: "B", optionText: "Smooth endoplasmic reticulum" },
        { optionKey: "C", optionText: "Lysosome" },
        { optionKey: "D", optionText: "Mitochondrial matrix" },
        { optionKey: "E", optionText: "Nucleolus" },
      ],
      correctOptionKey: "C",
      explanation:
        "Lysosomes maintain an acidic lumen (pH ~4.5–5.0) via V-type H+-ATPase proton pumps to activate acid hydrolases for intracellular digestion.",
      sourceReference: "MUR Decree 1005 Attachment A — Cell Biology",
      diagramDataUrl: null,
      diagramAltText: null,
      createdBy: "usr-demo-faculty",
    });

    this.versions.get(imatSeed.version.id)!.review_status = "IN_REVIEW";
  }

  private insertSeed(input: CreateQuestionBundleInput): {
    container: QuestionContainerRecord;
    version: QuestionVersionRecord;
  } {
    const questionId = crypto.randomUUID();
    const versionId = crypto.randomUUID();
    const now = new Date().toISOString();

    const container: QuestionContainerRecord = {
      id: questionId,
      content_scope: input.contentScope,
      institution_id: input.institutionId,
      current_version_id: versionId,
      created_by: input.createdBy,
      created_at: now,
      archived_at: null,
    };

    const version: QuestionVersionRecord = {
      id: versionId,
      question_id: questionId,
      version_number: 1,
      exam_track: input.examTrack,
      exam_version_id: input.examVersionId,
      section_code: input.sectionCode,
      syllabus_node_id: input.syllabusNodeId,
      syllabus_node_title: input.syllabusNodeTitle,
      question_type: input.questionType,
      question_text: input.questionText,
      difficulty: input.difficulty,
      explanation: input.explanation,
      diagram_storage_path: input.diagramDataUrl,
      diagram_alt_text: input.diagramAltText,
      source_reference: input.sourceReference,
      review_status: "DRAFT",
      review_comments: null,
      created_by: input.createdBy,
      reviewed_by: null,
      approved_at: null,
      created_at: now,
    };

    this.saveOptionsAndKey(versionId, input.options, input.correctOptionKey, input.createdBy);
    this.containers.set(questionId, container);
    this.versions.set(versionId, version);

    return { container, version };
  }

  private saveOptionsAndKey(
    versionId: string,
    opts: Array<{ optionKey: OptionKey; optionText: string }>,
    correctOptionKey: OptionKey,
    actorId: string,
  ): void {
    const optionRecords: QuestionOptionRecord[] = opts.map((opt, idx) => ({
      id: crypto.randomUUID(),
      question_version_id: versionId,
      option_key: opt.optionKey,
      option_text: opt.optionText,
      display_order: idx + 1,
      is_correct: opt.optionKey === correctOptionKey,
    }));

    const correctOption = optionRecords.find((o) => o.is_correct);
    if (!correctOption) {
      throw new Error(`Invalid correctOptionKey: ${correctOptionKey}`);
    }

    const answerKey: QuestionAnswerKeyRecord = {
      question_version_id: versionId,
      accepted_option_ids: [correctOption.id],
      correct_option_key: correctOptionKey,
      resolution_type: "STANDARD",
      reviewed_by: actorId,
      updated_at: new Date().toISOString(),
    };

    this.options.set(versionId, optionRecords);
    this.answerKeys.set(versionId, answerKey);
  }

  async listContainers(): Promise<QuestionContainerRecord[]> {
    return Array.from(this.containers.values()).sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    );
  }

  async getContainerById(questionId: string): Promise<QuestionContainerRecord | null> {
    return this.containers.get(questionId) || null;
  }

  async listVersionsByQuestionId(questionId: string): Promise<QuestionVersionRecord[]> {
    return Array.from(this.versions.values())
      .filter((v) => v.question_id === questionId)
      .sort((a, b) => b.version_number - a.version_number);
  }

  async getVersionById(versionId: string): Promise<QuestionVersionRecord | null> {
    return this.versions.get(versionId) || null;
  }

  async getOptionsByVersionId(versionId: string): Promise<QuestionOptionRecord[]> {
    return this.options.get(versionId) || [];
  }

  async getAnswerKeyByVersionId(versionId: string): Promise<QuestionAnswerKeyRecord | null> {
    return this.answerKeys.get(versionId) || null;
  }

  async createQuestionWithVersion(
    input: CreateQuestionBundleInput,
  ): Promise<{ container: QuestionContainerRecord; version: QuestionVersionRecord }> {
    return this.insertSeed(input);
  }

  async addVersionToQuestion(
    questionId: string,
    input: Omit<CreateQuestionBundleInput, "contentScope" | "institutionId">,
  ): Promise<QuestionVersionRecord> {
    const container = this.containers.get(questionId);
    if (!container) {
      throw new Error(`Question container not found: ${questionId}`);
    }

    const existingVersions = await this.listVersionsByQuestionId(questionId);
    const nextVersionNumber =
      existingVersions.length > 0
        ? Math.max(...existingVersions.map((v) => v.version_number)) + 1
        : 1;

    const versionId = crypto.randomUUID();
    const now = new Date().toISOString();

    const version: QuestionVersionRecord = {
      id: versionId,
      question_id: questionId,
      version_number: nextVersionNumber,
      exam_track: input.examTrack,
      exam_version_id: input.examVersionId,
      section_code: input.sectionCode,
      syllabus_node_id: input.syllabusNodeId,
      syllabus_node_title: input.syllabusNodeTitle,
      question_type: input.questionType,
      question_text: input.questionText,
      difficulty: input.difficulty,
      explanation: input.explanation,
      diagram_storage_path: input.diagramDataUrl,
      diagram_alt_text: input.diagramAltText,
      source_reference: input.sourceReference,
      review_status: "DRAFT",
      review_comments: null,
      created_by: input.createdBy,
      reviewed_by: null,
      approved_at: null,
      created_at: now,
    };

    this.saveOptionsAndKey(versionId, input.options, input.correctOptionKey, input.createdBy);
    this.versions.set(versionId, version);

    // Point container's current version to new immutable revision while preserving older versions
    container.current_version_id = versionId;
    return version;
  }

  async updateVersionReviewStatus(
    versionId: string,
    status: QuestionReviewStatus,
    reviewerId: string,
    comments?: string | null,
  ): Promise<QuestionVersionRecord> {
    const version = this.versions.get(versionId);
    if (!version) {
      throw new Error(`Question version not found: ${versionId}`);
    }

    version.review_status = status;
    version.reviewed_by = reviewerId;
    if (comments !== undefined) {
      version.review_comments = comments;
    }
    if (status === "APPROVED" || status === "PUBLISHED") {
      version.approved_at = version.approved_at || new Date().toISOString();
    }
    return version;
  }
}

let sharedQuestionRepo: InMemoryQuestionAuthoringRepository | null = null;

export function getQuestionAuthoringRepository(): QuestionAuthoringRepository {
  if (!sharedQuestionRepo) {
    sharedQuestionRepo = new InMemoryQuestionAuthoringRepository();
  }
  return sharedQuestionRepo;
}
