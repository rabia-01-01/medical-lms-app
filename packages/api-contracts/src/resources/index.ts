import { z } from 'zod';
import type { ExamTrackCode } from '../auth';

export const ResourceTypeEnum = z.enum([
  'NOTE',
  'PDF',
  'BOOK_REFERENCE',
  'DPP',
  'PYQ',
  'VIDEO',
  'IMAGE',
  'LINK',
]);
export type ResourceType = z.infer<typeof ResourceTypeEnum>;

export const PublicationStatusEnum = z.enum([
  'DRAFT',
  'PENDING_REVIEW',
  'PUBLISHED',
  'ARCHIVED',
  'REJECTED',
]);
export type PublicationStatus = z.infer<typeof PublicationStatusEnum>;

export const ContentScopeEnum = z.enum(['PLATFORM', 'INSTITUTION']);
export type ContentScope = z.infer<typeof ContentScopeEnum>;

export const CreateResourceSchema = z.object({
  title: z.string().min(3).max(200),
  description: z.string().max(1000).optional().nullable(),
  resourceType: ResourceTypeEnum,
  examVersionId: z.string().min(1),
  examTrackCode: z.enum(['NEET_UG', 'IMAT']).optional(),
  syllabusNodeId: z.string().optional().nullable(),
  syllabusNodeTitle: z.string().optional().nullable(),
  contentScope: ContentScopeEnum.default('PLATFORM'),
  institutionId: z.string().optional().nullable(),
  batchIds: z.array(z.string()).optional(),
  readingContent: z.string().optional().nullable(),
  fileName: z.string().optional(),
  mimeType: z.string().optional(),
  fileSizeBytes: z.number().int().nonnegative().optional(),
  fileContentBase64: z.string().max(15_000_000).optional().nullable(),
  publishImmediately: z.boolean().optional(),
  languageCode: z.string().default('en'),
});
export type CreateResourceInput = z.infer<typeof CreateResourceSchema>;

export const PublishResourceSchema = z.object({
  batchIds: z.array(z.string()).optional(),
});
export type PublishResourceInput = z.infer<typeof PublishResourceSchema>;

export interface ResourceFileDto {
  id: string;
  bucketId: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  previewDataUrl?: string | null;
}

export interface ResourceMetadataDto {
  id: string;
  contentScope: ContentScope;
  institutionId: string | null;
  examVersionId: string | null;
  examTrackCode: ExamTrackCode;
  syllabusNodeId: string | null;
  syllabusNodeTitle?: string | null;
  title: string;
  description: string | null;
  resourceType: ResourceType;
  readingContent: string | null;
  languageCode: string;
  status: PublicationStatus;
  eligibleBatchIds: string[];
  file: ResourceFileDto | null;
  publishedAt: string | null;
  createdAt: string;
}

export interface SignedUrlResponseDto {
  resourceId: string;
  signedUrl: string;
  expiresAt: string;
  expiresInSeconds: number;
  watermark: {
    viewerId: string;
    viewerEmail: string;
    issuedAt: string;
  };
}
