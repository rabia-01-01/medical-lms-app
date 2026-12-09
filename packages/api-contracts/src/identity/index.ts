import { z } from 'zod';
import type { ExamTrackCode } from '../auth';

export const AccessSourceEnum = z.enum(['PERSONAL', 'INSTITUTION', 'PROMOTIONAL']);
export type AccessSource = z.infer<typeof AccessSourceEnum>;

export const AccountStatusEnum = z.enum(['ACTIVE', 'SUSPENDED', 'PENDING', 'ARCHIVED']);
export type AccountStatus = z.infer<typeof AccountStatusEnum>;

export const InstitutionRoleEnum = z.enum(['STUDENT', 'FACULTY', 'INSTITUTE_ADMIN']);
export type InstitutionRole = z.infer<typeof InstitutionRoleEnum>;

export const UpdateProfileSchema = z.object({
  fullName: z.string().min(2).max(100).optional(),
  phone: z.string().max(20).optional().nullable(),
  preferredInterfaceLanguage: z.string().max(10).optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const SwitchExamYearSchema = z.object({
  examYear: z.number().int().min(2024).max(2030),
});
export type SwitchExamYearInput = z.infer<typeof SwitchExamYearSchema>;

export interface ExamAccessDto {
  id: string;
  profileId: string;
  examTrackId: string;
  examTrackCode: ExamTrackCode;
  examVersionId: string | null;
  examYear: number | null;
  accessSource: AccessSource;
  institutionId: string | null;
  status: AccountStatus;
  validFrom: string;
  validUntil: string | null;
}

export interface InstitutionMembershipDto {
  id: string;
  institutionId: string;
  institutionName: string;
  institutionSlug: string;
  role: InstitutionRole;
  status: AccountStatus;
  joinedAt: string;
}

export interface CurrentUserDto {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  avatarPath: string | null;
  preferredInterfaceLanguage: string;
  role?: 'STUDENT' | 'FACULTY' | 'INSTITUTE_ADMIN' | 'PLATFORM_ADMIN';
  status: AccountStatus;
  activeTracks: ExamTrackCode[];
  examAccesses: ExamAccessDto[];
  memberships: InstitutionMembershipDto[];
}
