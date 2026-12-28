import { z } from 'zod';
import { ExamTrackCodeEnum } from '../auth';

export const DifficultyLevelEnum = z.enum(['EASY', 'MEDIUM', 'HARD']);
export type DifficultyLevel = z.infer<typeof DifficultyLevelEnum>;

export const QuestionTypeEnum = z.enum([
  'SINGLE_SELECT_MCQ',
  'MULTIPLE_SELECT',
  'NUMERICAL',
  'ASSERTION_REASON',
]);
export type QuestionType = z.infer<typeof QuestionTypeEnum>;

export const QuestionReviewStatusEnum = z.enum([
  'DRAFT',
  'IN_REVIEW',
  'APPROVED',
  'REJECTED',
  'PUBLISHED',
  'ARCHIVED',
]);
export type QuestionReviewStatus = z.infer<typeof QuestionReviewStatusEnum>;

export const OptionKeyEnum = z.enum(['A', 'B', 'C', 'D', 'E']);
export type OptionKey = z.infer<typeof OptionKeyEnum>;

export const QuestionOptionInputSchema = z.object({
  optionKey: OptionKeyEnum,
  optionText: z.string().trim().min(1, 'Option text cannot be empty'),
});
export type QuestionOptionInput = z.infer<typeof QuestionOptionInputSchema>;

const BaseQuestionAuthoringSchema = z.object({
  examTrack: ExamTrackCodeEnum,
  examVersionId: z.string().min(1).default('ver-neet-2026'),
  sectionCode: z.string().trim().min(1, 'Section code is required'),
  syllabusNodeId: z.string().optional().nullable(),
  syllabusNodeTitle: z.string().optional().nullable(),
  questionType: QuestionTypeEnum.default('SINGLE_SELECT_MCQ'),
  questionText: z.string().trim().min(10, 'Question text must be at least 10 characters'),
  difficulty: DifficultyLevelEnum.default('MEDIUM'),
  options: z.array(QuestionOptionInputSchema).min(4).max(5),
  correctOptionKey: OptionKeyEnum,
  explanation: z.string().trim().min(15, 'Explanation must be at least 15 characters'),
  sourceReference: z.string().trim().optional().nullable(),
  diagramDataUrl: z.string().max(10_000_000).optional().nullable(),
  diagramAltText: z.string().max(300).optional().nullable(),
  contentScope: z.enum(['PLATFORM', 'INSTITUTION']).default('INSTITUTION'),
});

export function validateTrackOptionRules(data: {
  examTrack: 'NEET_UG' | 'IMAT';
  options: Array<{ optionKey: OptionKey; optionText: string }>;
  correctOptionKey: OptionKey;
}): string | null {
  const expectedKeys: OptionKey[] =
    data.examTrack === 'NEET_UG' ? ['A', 'B', 'C', 'D'] : ['A', 'B', 'C', 'D', 'E'];

  if (data.options.length !== expectedKeys.length) {
    return `${data.examTrack} questions must have exactly ${expectedKeys.length} options (${expectedKeys.join(', ')}).`;
  }

  for (let i = 0; i < expectedKeys.length; i++) {
    if (data.options[i].optionKey !== expectedKeys[i]) {
      return `Option ${i + 1} must use key '${expectedKeys[i]}' for ${data.examTrack}.`;
    }
  }

  const normalized = data.options.map((o) => o.optionText.trim().toLowerCase());
  if (new Set(normalized).size !== normalized.length) {
    return 'All options must have unique text.';
  }

  if (!expectedKeys.includes(data.correctOptionKey)) {
    return `Correct option key '${data.correctOptionKey}' is invalid for ${data.examTrack}.`;
  }

  return null;
}

export const QuestionAuthoringInputSchema = BaseQuestionAuthoringSchema.superRefine((data, ctx) => {
  const err = validateTrackOptionRules(data);
  if (err) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: err,
      path: ['options'],
    });
  }
});
export type QuestionAuthoringInput = z.infer<typeof QuestionAuthoringInputSchema>;

export const CreateQuestionVersionSchema = BaseQuestionAuthoringSchema.superRefine((data, ctx) => {
  const err = validateTrackOptionRules(data);
  if (err) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: err,
      path: ['options'],
    });
  }
});
export type CreateQuestionVersionInput = z.infer<typeof CreateQuestionVersionSchema>;

export const QuestionVersionReviewSchema = z.object({
  decision: z.enum(['SUBMIT_FOR_REVIEW', 'APPROVE', 'REJECT', 'PUBLISH']),
  comments: z.string().max(1000).optional(),
});
export type QuestionVersionReviewInput = z.infer<typeof QuestionVersionReviewSchema>;

export const AIDraftGenerateInputSchema = z.object({
  examCode: ExamTrackCodeEnum,
  examVersionId: z.string().min(1),
  sectionId: z.string().min(1),
  syllabusNodeId: z.string().min(1),
  subject: z.string().trim().min(1),
  topic: z.string().trim().min(1),
  subtopic: z.string().trim().optional(),
  difficulty: DifficultyLevelEnum,
  count: z.number().int().min(1).max(50).default(2),
  languageCode: z.string().default('en'),
  referenceMaterial: z.string().optional(),
  examYear: z.number().int().optional(),
});
export type AIDraftGenerateInput = z.infer<typeof AIDraftGenerateInputSchema>;

export const ReviewDecisionSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
  comments: z.string().optional(),
  edits: z
    .object({
      questionText: z.string().min(10).optional(),
      explanation: z.string().min(20).optional(),
    })
    .optional(),
});
export type ReviewDecisionInput = z.infer<typeof ReviewDecisionSchema>;

export interface QuestionOptionDto {
  id: string;
  optionKey: OptionKey;
  optionText: string;
  displayOrder: number;
  isCorrect: boolean;
}

export interface QuestionVersionDto {
  id: string;
  questionId: string;
  versionNumber: number;
  examTrack: 'NEET_UG' | 'IMAT';
  examVersionId: string;
  sectionCode: string;
  syllabusNodeId: string | null;
  syllabusNodeTitle: string | null;
  questionType: QuestionType;
  questionText: string;
  difficulty: DifficultyLevel;
  options: QuestionOptionDto[];
  correctOptionKey: OptionKey;
  explanation: string;
  sourceReference: string | null;
  diagramDataUrl: string | null;
  diagramAltText: string | null;
  reviewStatus: QuestionReviewStatus;
  reviewComments: string | null;
  createdBy: string;
  reviewedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
}

export interface QuestionContainerDto {
  id: string;
  contentScope: 'PLATFORM' | 'INSTITUTION';
  institutionId: string | null;
  currentVersionId: string;
  currentVersion: QuestionVersionDto;
  versionsCount: number;
  createdBy: string;
  createdAt: string;
}

export const BulkQuestionAuthoringSchema = z.object({
  questions: z.array(QuestionAuthoringInputSchema).min(1).max(50),
  publishCount: z.number().int().min(0).max(50).optional(),
});
export type BulkQuestionAuthoringInput = z.infer<typeof BulkQuestionAuthoringSchema>;

export interface BulkQuestionAuthoringResultDto {
  createdCount: number;
  publishedCount: number;
  draftCount: number;
  items: QuestionContainerDto[];
}

export const BulkQuestionVersionReviewSchema = z.object({
  versionIds: z.array(z.string().min(1)).min(1).max(50),
  decision: z.enum(['SUBMIT_FOR_REVIEW', 'APPROVE', 'REJECT', 'PUBLISH']),
  comments: z.string().max(1000).optional(),
});
export type BulkQuestionVersionReviewInput = z.infer<typeof BulkQuestionVersionReviewSchema>;

export const BulkAIReviewDecisionSchema = z.object({
  reviewIds: z.array(z.string().min(1)).min(1).max(50),
  decision: z.enum(['APPROVE', 'REJECT']),
  publishApproved: z.boolean().optional().default(false),
  comments: z.string().max(1000).optional(),
});
export type BulkAIReviewDecisionInput = z.infer<typeof BulkAIReviewDecisionSchema>;

export interface AIDraftReviewItemDto {
  id: string;
  generationJobId: string;
  examCode: 'NEET_UG' | 'IMAT';
  subject: string;
  topic: string;
  reviewStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EDITED';
  validationStatus: 'PENDING' | 'PASSED' | 'FAILED';
  createdAt: string;
  draftPayload: {
    questionText: string;
    difficulty: DifficultyLevel;
    subject: string;
    topic: string;
    options: Array<{
      optionKey: OptionKey;
      optionText: string;
      isCorrect: boolean;
    }>;
    correctOptionKey: OptionKey;
    explanation: string;
    sourceReference?: string;
  };
}
