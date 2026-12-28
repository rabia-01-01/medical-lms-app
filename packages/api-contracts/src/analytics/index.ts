import type { ExamTrackCode } from '../auth';
import type { AssessmentType } from '../assessments';

export type MasteryLevel = 'STRONG' | 'MODERATE' | 'NEEDS_FOCUS';
export type RevisionPriority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface SectionPerformanceDto {
  sectionCode: string;
  sectionLabel: string;
  questionsAttempted: number;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  rawScore: number;
  maxScore: number;
  accuracyPercentage: number;
  coveragePercentage: number;
  masteryLevel: MasteryLevel;
}

export interface TopicMasteryDto {
  topicKey: string;
  topicTitle: string;
  sectionCode: string;
  questionsSeen: number;
  questionsAttempted: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  accuracyPercentage: number;
  priority: RevisionPriority;
  recommendation: string;
}

export interface AttemptTrendPointDto {
  attemptId: string;
  assessmentId: string;
  assessmentTitle: string;
  assessmentType: AssessmentType;
  submittedAt: string;
  rawScore: number;
  maxPossibleScore: number;
  percentage: number;
  accuracyPercentage: number;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
}

export interface ScoreBenchmarkDto {
  studentAveragePercentage: number;
  studentBestPercentage: number;
  studentBestRawScore: number;
  studentLatestRawScore: number;
  maxScaleScore: number;
  projectedExamScore: number;
  targetCompetitiveThreshold: number;
  cohortAveragePercentage: number | null;
  cohortAttemptCount: number;
}

export interface StudentAnalyticsReportDto {
  profileId: string;
  examTrack: ExamTrackCode;
  generatedAt: string;
  totalAttempts: number;
  totalQuestionsSolved: number;
  totalCorrect: number;
  totalIncorrect: number;
  totalUnanswered: number;
  overallAccuracyPercentage: number;
  overallScorePercentage: number;
  benchmark: ScoreBenchmarkDto;
  sectionBreakdown: SectionPerformanceDto[];
  scoreHistory: AttemptTrendPointDto[];
  revisionIntelligence: TopicMasteryDto[];
  strengths: string[];
  focusAreas: string[];
}

export interface CohortAnalyticsSummaryDto {
  examTrack: ExamTrackCode;
  generatedAt: string;
  totalStudentsEvaluated: number;
  totalSubmittedAttempts: number;
  cohortAveragePercentage: number;
  cohortAverageAccuracyPercentage: number;
  highestRawScore: number;
  maxScaleScore: number;
  sectionHealth: SectionPerformanceDto[];
  topWeakTopics: TopicMasteryDto[];
}
