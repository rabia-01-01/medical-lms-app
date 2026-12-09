import { z } from 'zod';
import { ExamTrackCodeEnum } from '../auth';

export const AssessmentTypeEnum = z.enum(['TOPIC_PRACTICE', 'SUBJECT_TEST', 'FULL_MOCK']);
export type AssessmentType = z.infer<typeof AssessmentTypeEnum>;

export const CreateAttemptSchema = z.object({
  assessmentId: z.string().min(1),
});
export type CreateAttemptInput = z.infer<typeof CreateAttemptSchema>;

export const AutosaveAnswerSchema = z.object({
  attemptId: z.string().min(1),
  questionVersionId: z.string().min(1),
  selectedOptionIds: z.array(z.string().min(1)),
  isMarkedForReview: z.boolean().default(false),
  timeSpentSeconds: z.number().nonnegative().optional(),
});
export type AutosaveAnswerInput = z.infer<typeof AutosaveAnswerSchema>;

export const AutosaveAnswerBodySchema = z.object({
  questionVersionId: z.string().min(1),
  selectedOptionIds: z.array(z.string().min(1)),
  isMarkedForReview: z.boolean().default(false),
  timeSpentSeconds: z.number().nonnegative().optional(),
});
export type AutosaveAnswerBodyInput = z.infer<typeof AutosaveAnswerBodySchema>;

export const CreateAssessmentSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().trim().max(1000).optional(),
  examTrack: ExamTrackCodeEnum,
  examYear: z.number().int().min(2024).max(2030).default(2026),
  assessmentType: AssessmentTypeEnum.default('TOPIC_PRACTICE'),
  durationMinutes: z.number().int().min(1).max(240).default(30),
  questionVersionIds: z.array(z.string().min(1)).min(1, 'Select at least one published question'),
});
export type CreateAssessmentInput = z.infer<typeof CreateAssessmentSchema>;

export const SubmitAssessmentSchema = z.object({
  attemptId: z.string().min(1),
  clientFinishedAt: z.string().datetime(),
});
export type SubmitAssessmentInput = z.infer<typeof SubmitAssessmentSchema>;

export interface AssessmentSummaryDto {
  id: string;
  title: string;
  description: string;
  examTrack: z.infer<typeof ExamTrackCodeEnum>;
  examYear: number;
  assessmentType: AssessmentType;
  questionCount: number;
  durationMinutes: number;
  maxMarks: number;
  optionCount: 4 | 5;
  markingSummary: string;
  sections: string[];
}

export interface StudentQuestionViewDto {
  id: string;
  questionVersionId: string;
  sectionCode: string;
  syllabusNodeId?: string | null;
  syllabusNodeTitle?: string | null;
  questionNumber: number;
  stem: string;
  options: {
    id: string;
    optionKey: string;
    text: string;
  }[];
  // Correct answers and explanations are STRICTLY excluded during active testing!
}

export interface AssessmentAttemptDto {
  attemptId: string;
  assessmentId: string;
  title: string;
  examTrack: z.infer<typeof ExamTrackCodeEnum>;
  examYear: number;
  optionCount: 4 | 5;
  totalQuestions: number;
  durationMinutes: number;
  startedAt: string;
  serverDeadlineAt: string;
  questions: StudentQuestionViewDto[];
  savedAnswers?: Record<
    string,
    {
      selectedOptionIds: string[];
      isMarkedForReview: boolean;
    }
  >;
}

export interface SectionScoreBreakdownDto {
  sectionCode: string;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  score: number;
  maxScore: number;
}

export interface AssessmentQuestionSolutionDto {
  questionVersionId: string;
  sectionCode: string;
  syllabusNodeId?: string | null;
  syllabusNodeTitle?: string | null;
  questionNumber: number;
  stem: string;
  options: {
    id: string;
    optionKey: string;
    text: string;
  }[];
  selectedOptionIds: string[];
  correctOptionIds: string[];
  isCorrect: boolean;
  isUnanswered: boolean;
  marksAwarded: number;
  explanation: string;
}

export interface AssessmentResultDto {
  attemptId: string;
  assessmentId: string;
  title: string;
  examTrack: z.infer<typeof ExamTrackCodeEnum>;
  examYear: number;
  rawScore: number;
  maxPossibleScore: number;
  percentage: number;
  accuracyPercentage: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  scoringPolicyVersion: string;
  submittedAt: string;
  sectionBreakdown: Record<string, SectionScoreBreakdownDto>;
  solutions: AssessmentQuestionSolutionDto[];
}
