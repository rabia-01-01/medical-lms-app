import { z } from 'zod';
import { ExamTrackCodeEnum } from '../auth';

export const CreateBatchSchema = z.object({
  name: z.string().trim().min(3, 'Batch name must be at least 3 characters').max(120),
  examTrack: ExamTrackCodeEnum,
  academicCycle: z.string().trim().min(4).max(30).default('2026-2027'),
  startsOn: z.string().trim().min(8),
  endsOn: z.string().trim().min(8),
  capacity: z.number().int().positive().max(5000).nullable().optional(),
});
export type CreateBatchInput = z.infer<typeof CreateBatchSchema>;

export interface BatchDto {
  id: string;
  institutionId: string;
  institutionName: string;
  name: string;
  examTrack: z.infer<typeof ExamTrackCodeEnum>;
  academicCycle: string;
  startsOn: string;
  endsOn: string;
  capacity: number | null;
  enrolledCount: number;
  status: 'ACTIVE' | 'ARCHIVED';
  isEnrolled?: boolean;
  createdAt: string;
}

export interface BatchEnrollmentDto {
  id: string;
  batchId: string;
  profileId: string;
  status: 'ACTIVE' | 'WITHDRAWN';
  enrolledAt: string;
  batch: BatchDto;
}
