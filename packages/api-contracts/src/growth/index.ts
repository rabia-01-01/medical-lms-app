import { z } from 'zod';
import { ExamTrackCodeEnum } from '../auth';

export const PlanAudienceEnum = z.enum(['STUDENT', 'INSTITUTE']);
export type PlanAudience = z.infer<typeof PlanAudienceEnum>;

export const PlanTrackScopeEnum = z.enum(['NEET_UG', 'IMAT', 'BOTH']);
export type PlanTrackScope = z.infer<typeof PlanTrackScopeEnum>;

export const BillingCycleEnum = z.enum(['MONTHLY', 'ANNUAL']);
export type BillingCycle = z.infer<typeof BillingCycleEnum>;

export const PaymentMethodEnum = z.enum(['CARD', 'UPI', 'INVOICE', 'SANDBOX_TEST']);
export type PaymentMethod = z.infer<typeof PaymentMethodEnum>;

export const DiscountCategoryEnum = z.enum(['COUPON_CODE', 'DIRECT_DISCOUNT', 'REFERRAL_DISCOUNT']);
export type DiscountCategory = z.infer<typeof DiscountCategoryEnum>;

export const DiscountTypeEnum = z.enum(['PERCENTAGE', 'FIXED_INR']);
export type DiscountType = z.infer<typeof DiscountTypeEnum>;

export const CreatePlanSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'Plan code must be alphanumeric/underscore/hyphen'),
  name: z.string().trim().min(3).max(120),
  audience: PlanAudienceEnum.default('STUDENT'),
  trackScope: PlanTrackScopeEnum.default('BOTH'),
  monthlyPriceInr: z.number().min(0).max(500000),
  annualPriceInr: z.number().min(0).max(5000000),
  maxStudents: z.number().int().positive().nullable().optional(),
  features: z.array(z.string().trim().min(2)).min(1),
});
export type CreatePlanInput = z.infer<typeof CreatePlanSchema>;

export interface SubscriptionPlanDto {
  id: string;
  code: string;
  name: string;
  audience: PlanAudience;
  trackScope: PlanTrackScope;
  monthlyPriceInr: number;
  annualPriceInr: number;
  maxStudents: number | null;
  features: string[];
  isRecommended?: boolean;
}

export const CreateCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, 'Code must be at least 3 characters')
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'Code may only contain letters, numbers, hyphens, or underscores'),
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(140),
  discountCategory: DiscountCategoryEnum.default('COUPON_CODE'),
  discountType: DiscountTypeEnum.default('PERCENTAGE'),
  discountValue: z.number().positive('Discount value must be greater than 0').max(100000),
  referralSource: z.string().trim().max(80).optional().nullable(),
  applicableAudience: z.enum(['ALL', 'STUDENT', 'INSTITUTE']).default('ALL'),
  applicablePlanCode: z.string().trim().max(40).optional().nullable(),
  maxUses: z.number().int().positive().max(100000).nullable().optional(),
  expiresAt: z.string().trim().optional().nullable(),
});
export type CreateCouponInput = z.infer<typeof CreateCouponSchema>;

export interface CouponDto {
  id: string;
  code: string;
  title: string;
  discountCategory: DiscountCategory;
  discountType: DiscountType;
  discountValue: number;
  referralSource: string | null;
  applicableAudience: 'ALL' | 'STUDENT' | 'INSTITUTE';
  applicablePlanCode: string | null;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
}

export const ValidateDiscountSchema = z.object({
  planCode: z.string().trim().min(2),
  billingCycle: BillingCycleEnum.default('ANNUAL'),
  couponCode: z.string().trim().optional().nullable(),
  referralSource: z.string().trim().optional().nullable(),
});
export type ValidateDiscountInput = z.infer<typeof ValidateDiscountSchema>;

export interface DiscountPreviewDto {
  planCode: string;
  billingCycle: BillingCycle;
  originalAmountInr: number;
  discountAppliedInr: number;
  finalAmountInr: number;
  appliedCouponCode: string | null;
  appliedCategory: DiscountCategory | null;
  referralSource: string | null;
  message: string;
}

export const CreateCheckoutSchema = z.object({
  planCode: z.string().trim().min(2),
  billingCycle: BillingCycleEnum.default('ANNUAL'),
  paymentMethod: PaymentMethodEnum.default('SANDBOX_TEST'),
  institutionId: z.string().optional().nullable(),
  couponCode: z.string().trim().optional().nullable(),
  referralSource: z.string().trim().optional().nullable(),
});
export type CreateCheckoutInput = z.infer<typeof CreateCheckoutSchema>;

export interface SubscriptionDto {
  id: string;
  subscriberId: string;
  subscriberType: PlanAudience;
  planCode: string;
  planName: string;
  trackScope: PlanTrackScope;
  billingCycle: BillingCycle;
  status: 'ACTIVE' | 'CANCELLED';
  originalAmountInr?: number;
  discountAppliedInr?: number;
  appliedCouponCode?: string | null;
  referralSource?: string | null;
  amountPaidInr: number;
  currency: 'INR';
  startedAt: string;
  expiresAt: string;
  transactionRef: string;
}

export interface PaymentTransactionDto {
  id: string;
  subscriptionId: string;
  subscriberId: string;
  planCode: string;
  originalAmountInr?: number;
  discountAppliedInr?: number;
  appliedCouponCode?: string | null;
  referralSource?: string | null;
  amountInr: number;
  currency: 'INR';
  paymentMethod: PaymentMethod;
  status: 'SUCCEEDED' | 'REFUNDED';
  referenceCode: string;
  createdAt: string;
}

export const AdminCreatePaymentSchema = z.object({
  subscriberId: z.string().trim().min(2),
  planCode: z.string().trim().min(2),
  amountInr: z.number().min(0).max(5000000),
  paymentMethod: PaymentMethodEnum.default('INVOICE'),
  couponCode: z.string().trim().optional().nullable(),
  referralSource: z.string().trim().optional().nullable(),
});
export type AdminCreatePaymentInput = z.infer<typeof AdminCreatePaymentSchema>;

export const AdminUserRoleEnum = z.enum([
  'STUDENT',
  'FACULTY',
  'CONSULTANT_AGENT',
  'INSTITUTE_ADMIN',
  'PLATFORM_ADMIN',
]);
export type AdminUserRole = z.infer<typeof AdminUserRoleEnum>;

export const AdminCreateUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email is required'),
  password: z.string().trim().min(6, 'Password must be at least 6 characters').max(100).optional(),
  role: AdminUserRoleEnum.default('STUDENT'),
  examTrack: PlanTrackScopeEnum.default('NEET_UG'),
  institutionId: z.string().trim().optional().nullable(),
  referralCode: z.string().trim().max(40).optional().nullable(),
});
export type AdminCreateUserInput = z.infer<typeof AdminCreateUserSchema>;

export interface AdminUserDto {
  id: string;
  fullName: string;
  email: string;
  role: AdminUserRole;
  examTracks: Array<'NEET_UG' | 'IMAT'>;
  institutionId: string | null;
  referralCode?: string | null;
  status: 'ACTIVE' | 'PENDING' | 'SUSPENDED';
  passwordResetRequested?: boolean;
  hasActiveResetCode?: boolean;
  createdAt: string;
}

export const AdminDirectResetPasswordSchema = z.object({
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});
export type AdminDirectResetPasswordInput = z.infer<typeof AdminDirectResetPasswordSchema>;

export const OnboardInstituteSchema = z.object({
  name: z.string().trim().min(3, 'Institute name must be at least 3 characters').max(120),
  code: z
    .string()
    .trim()
    .min(3)
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/, 'Code may only contain letters, numbers, hyphens, or underscores'),
  city: z.string().trim().min(2).max(80),
  country: z.string().trim().min(2).max(80).default('India'),
  adminEmail: z.string().trim().email('Valid administrator email required'),
  supportedTracks: PlanTrackScopeEnum.default('BOTH'),
  seatLimit: z.number().int().min(10).max(10000).default(250),
});
export type OnboardInstituteInput = z.infer<typeof OnboardInstituteSchema>;

export const UpdateInstituteStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED']),
});
export type UpdateInstituteStatusInput = z.infer<typeof UpdateInstituteStatusSchema>;

export interface InstituteDto {
  id: string;
  name: string;
  code: string;
  city: string;
  country: string;
  adminEmail: string;
  supportedTracks: PlanTrackScope;
  seatLimit: number;
  enrolledStudents: number;
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
}

export const StudyAssistantAskSchema = z.object({
  examTrack: ExamTrackCodeEnum,
  subject: z.string().trim().max(120).optional(),
  topic: z.string().trim().max(200).optional(),
  question: z.string().trim().min(3, 'Please enter a study question (min 3 characters)').max(1500),
  contextSummary: z.string().trim().max(800).optional(),
});
export type StudyAssistantAskInput = z.infer<typeof StudyAssistantAskSchema>;

export interface StudyAssistantResponseDto {
  id: string;
  examTrack: z.infer<typeof ExamTrackCodeEnum>;
  subject: string;
  topic: string;
  answer: string;
  studyTips: string[];
  recommendedAction: string;
  provider: 'GROQ' | 'CURRICULUM_FALLBACK';
  groundingNote: string;
  createdAt: string;
}
