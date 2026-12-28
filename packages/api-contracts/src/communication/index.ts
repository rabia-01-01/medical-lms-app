import { z } from 'zod';

export const CommunicationTrackScopeEnum = z.enum(['ALL', 'NEET_UG', 'IMAT']);
export type CommunicationTrackScope = z.infer<typeof CommunicationTrackScopeEnum>;

export const AnnouncementPriorityEnum = z.enum(['NORMAL', 'HIGH', 'URGENT']);
export type AnnouncementPriority = z.infer<typeof AnnouncementPriorityEnum>;

export const CreateAnnouncementSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  body: z.string().trim().min(5, 'Message must be at least 5 characters').max(3000),
  examTrack: CommunicationTrackScopeEnum.default('ALL'),
  priority: AnnouncementPriorityEnum.default('NORMAL'),
});
export type CreateAnnouncementInput = z.infer<typeof CreateAnnouncementSchema>;

export interface AnnouncementDto {
  id: string;
  title: string;
  body: string;
  examTrack: CommunicationTrackScope;
  priority: AnnouncementPriority;
  createdById: string;
  createdByName: string;
  createdByRole: string;
  createdAt: string;
}

export const CommunityCategoryEnum = z.enum(['ADMINISTRATION', 'ACADEMIC', 'TECHNICAL', 'GENERAL']);
export type CommunityCategory = z.infer<typeof CommunityCategoryEnum>;

export const CommunityPostStatusEnum = z.enum(['OPEN', 'RESOLVED']);
export type CommunityPostStatus = z.infer<typeof CommunityPostStatusEnum>;

export const CreateCommunityPostSchema = z.object({
  title: z.string().trim().min(3, 'Subject must be at least 3 characters').max(200),
  body: z.string().trim().min(5, 'Message must be at least 5 characters').max(3000),
  category: CommunityCategoryEnum.default('ADMINISTRATION'),
  examTrack: CommunicationTrackScopeEnum.default('ALL'),
});
export type CreateCommunityPostInput = z.infer<typeof CreateCommunityPostSchema>;

export const CreateCommunityReplySchema = z.object({
  body: z.string().trim().min(2, 'Reply must be at least 2 characters').max(2000),
});
export type CreateCommunityReplyInput = z.infer<typeof CreateCommunityReplySchema>;

export const UpdateCommunityStatusSchema = z.object({
  status: CommunityPostStatusEnum,
});
export type UpdateCommunityStatusInput = z.infer<typeof UpdateCommunityStatusSchema>;

export interface CommunityReplyDto {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  body: string;
  createdAt: string;
}

export interface CommunityPostDto {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  category: CommunityCategory;
  examTrack: CommunicationTrackScope;
  title: string;
  body: string;
  status: CommunityPostStatus;
  replies: CommunityReplyDto[];
  createdAt: string;
}

export const CalendarEventTypeEnum = z.enum(['EXAM', 'LECTURE', 'DEADLINE', 'DOUBT_SESSION']);
export type CalendarEventType = z.infer<typeof CalendarEventTypeEnum>;

export const CreateCalendarEventSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(180),
  description: z.string().trim().max(1000).optional().nullable(),
  eventType: CalendarEventTypeEnum.default('EXAM'),
  examTrack: CommunicationTrackScopeEnum.default('ALL'),
  startsAt: z.string().trim().min(8),
  endsAt: z.string().trim().min(8),
});
export type CreateCalendarEventInput = z.infer<typeof CreateCalendarEventSchema>;

export interface CalendarEventDto {
  id: string;
  title: string;
  description: string | null;
  eventType: CalendarEventType;
  examTrack: CommunicationTrackScope;
  startsAt: string;
  endsAt: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
}

export const CreatePollSchema = z.object({
  question: z.string().trim().min(5, 'Poll question must be at least 5 characters').max(240),
  examTrack: CommunicationTrackScopeEnum.default('ALL'),
  options: z.array(z.string().trim().min(1).max(120)).min(2, 'At least 2 options').max(6),
});
export type CreatePollInput = z.infer<typeof CreatePollSchema>;

export const VotePollSchema = z.object({
  optionId: z.string().trim().min(1),
});
export type VotePollInput = z.infer<typeof VotePollSchema>;

export interface PollOptionDto {
  id: string;
  label: string;
  voteCount: number;
}

export interface PollDto {
  id: string;
  question: string;
  examTrack: CommunicationTrackScope;
  options: PollOptionDto[];
  totalVotes: number;
  votedOptionId?: string | null;
  createdById: string;
  createdByName: string;
  createdAt: string;
}
