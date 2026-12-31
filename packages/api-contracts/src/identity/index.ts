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

export const LoginCredentialsSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(4, 'Password is required'),
});
export type LoginCredentialsInput = z.infer<typeof LoginCredentialsSchema>;

export interface CurrentUserDto {
  id: string;
  email: string;
  fullName: string | null;
  phone: string | null;
  avatarPath: string | null;
  preferredInterfaceLanguage: string;
  role?: 'STUDENT' | 'FACULTY' | 'CONSULTANT_AGENT' | 'INSTITUTE_ADMIN' | 'PLATFORM_ADMIN';
  referralCode?: string | null;
  status: AccountStatus;
  activeTracks: ExamTrackCode[];
  examAccesses: ExamAccessDto[];
  memberships: InstitutionMembershipDto[];
}

export interface AuthLoginResponseDto {
  token: string;
  user: CurrentUserDto;
}

export const PortalSignupRoleEnum = z.enum([
  'STUDENT',
  'FACULTY',
  'CONSULTANT_AGENT',
  'INSTITUTE_ADMIN',
  'PLATFORM_ADMIN',
]);
export type PortalSignupRole = z.infer<typeof PortalSignupRoleEnum>;

export const PortalSignupSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  phone: z.string().trim().max(30).optional().nullable(),
  role: PortalSignupRoleEnum.default('STUDENT'),
  examTrack: z.enum(['NEET_UG', 'IMAT', 'BOTH']).default('NEET_UG'),
  department: z.string().trim().max(120).optional().nullable(),
  institutionTitle: z.string().trim().max(120).optional().nullable(),
  specialization: z.string().trim().max(160).optional().nullable(),
  referralCode: z.string().trim().max(40).optional().nullable(),
});
export type PortalSignupInput = z.infer<typeof PortalSignupSchema>;

export const DeleteOwnAccountSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
  password: z.string().min(4, 'Password is required'),
});
export type DeleteOwnAccountInput = z.infer<typeof DeleteOwnAccountSchema>;

export const ResetPortalPasswordSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});
export type ResetPortalPasswordInput = z.infer<typeof ResetPortalPasswordSchema>;

export const ForgotPasswordRequestSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
});
export type ForgotPasswordRequestInput = z.infer<typeof ForgotPasswordRequestSchema>;

export const ResetPasswordWithCodeSchema = z.object({
  email: z.string().trim().email('Valid email address is required'),
  code: z.string().trim().min(4, 'Reset code is required').max(20),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});
export type ResetPasswordWithCodeInput = z.infer<typeof ResetPasswordWithCodeSchema>;
