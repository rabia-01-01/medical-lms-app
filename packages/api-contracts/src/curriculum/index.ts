import { z } from 'zod';
import type { ExamTrackCode } from '../auth';

export const SyllabusNodeTypeEnum = z.enum(['SUBJECT', 'SECTION', 'CHAPTER', 'TOPIC', 'SKILL']);
export type SyllabusNodeType = z.infer<typeof SyllabusNodeTypeEnum>;

export const ProgressStatusEnum = z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED']);
export type ProgressStatus = z.infer<typeof ProgressStatusEnum>;

export const UpdateTopicProgressSchema = z.object({
  status: ProgressStatusEnum,
  masteryScore: z.number().min(0).max(100).optional().nullable(),
  examTrack: z.enum(['NEET_UG', 'IMAT']).optional(),
  subjectName: z.string().trim().max(120).optional(),
  chapterId: z.string().trim().max(120).optional(),
  chapterTitle: z.string().trim().max(200).optional(),
  topicTitle: z.string().trim().max(240).optional(),
});
export type UpdateTopicProgressInput = z.infer<typeof UpdateTopicProgressSchema>;

export interface ExamTrackDto {
  id: string;
  code: ExamTrackCode;
  displayName: string;
  authorityName: string;
  officialWebsite: string | null;
  status: string;
}

export interface ExamVersionDto {
  id: string;
  examTrackId: string;
  examTrackCode: ExamTrackCode;
  examYear: number;
  academicCycle: string;
  versionNumber: string;
  status: string;
  officialSourceUrl: string;
}

export interface SyllabusNodeDto {
  id: string;
  syllabusVersionId?: string;
  parentId: string | null;
  examTrack: ExamTrackCode;
  nodeType: SyllabusNodeType;
  code: string;
  title: string;
  description?: string | null;
  displayOrder: number;
  sourceReference?: string | null;
  learningObjectives?: string[];
  isCompleted?: boolean;
}

export interface SyllabusTreeNodeDto extends SyllabusNodeDto {
  depth: number;
  children: SyllabusTreeNodeDto[];
}

export interface SyllabusTreeDto {
  examVersionId: string;
  syllabusVersionId: string;
  examTrackCode: ExamTrackCode;
  examYear: number;
  totalNodes: number;
  nodes: SyllabusTreeNodeDto[];
}

export interface TopicProgressDto {
  id: string;
  profileId: string;
  syllabusNodeId: string;
  status: ProgressStatus;
  masteryScore: number | null;
  completedAt: string | null;
  updatedAt: string;
}

export interface StudentTopicDetailDto {
  syllabusNodeId: string;
  subjectName: string;
  chapterId: string;
  chapterTitle: string;
  topicTitle: string;
  status: ProgressStatus;
  completedAt: string | null;
  updatedAt: string;
}

export interface StudentLearningSummaryDto {
  profileId: string;
  fullName: string;
  email: string;
  examTrack: ExamTrackCode;
  totalChaptersInTrack: number;
  totalTopicsInTrack: number;
  chaptersCompletedCount: number;
  chaptersInProgressCount: number;
  topicsCompletedCount: number;
  topicsInProgressCount: number;
  completionPercent: number;
  completedChapters: string[];
  completedTopics: StudentTopicDetailDto[];
  lastActivityAt: string | null;
}
