import type {
  AdminCreatePaymentInput,
  AdminCreateUserInput,
  AdminUserDto,
  CouponDto,
  CreateCheckoutInput,
  CreateCouponInput,
  CreatePlanInput,
  DiscountPreviewDto,
  InstituteDto,
  OnboardInstituteInput,
  PaymentTransactionDto,
  PlanAudience,
  SubscriptionDto,
  SubscriptionPlanDto,
  ValidateDiscountInput,
} from "@MedPrep/api-contracts";
import { AuthenticatedUser } from "../../middleware/authenticate";
import { InMemoryPlatformRepository, getPlatformRepository } from "./platform.repository";

export class PlatformForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlatformForbiddenError";
  }
}

export class PlatformNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlatformNotFoundError";
  }
}

export class PlatformConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PlatformConflictError";
  }
}

export class PlatformService {
  constructor(private readonly repository: InMemoryPlatformRepository = getPlatformRepository()) {}

  private assertAdmin(user: AuthenticatedUser): void {
    if (!["INSTITUTE_ADMIN", "PLATFORM_ADMIN"].includes(user.role)) {
      throw new PlatformForbiddenError(
        "Access denied. Full administrative privileges are required.",
      );
    }
  }

  private isCouponApplicable(c: CouponDto, plan: SubscriptionPlanDto): boolean {
    if (!c.isActive) return false;
    if (c.maxUses !== null && c.usedCount >= c.maxUses) return false;
    if (c.expiresAt && new Date(c.expiresAt).getTime() < Date.now()) return false;
    if (c.applicableAudience !== "ALL" && c.applicableAudience !== plan.audience) return false;
    if (c.applicablePlanCode && c.applicablePlanCode.toUpperCase() !== plan.code.toUpperCase()) {
      return false;
    }
    return true;
  }

  private computeCouponSavings(c: CouponDto, basePrice: number): number {
    if (basePrice <= 0) return 0;
    const rawSavings =
      c.discountType === "PERCENTAGE"
        ? Math.round((basePrice * Math.min(100, c.discountValue)) / 100)
        : Math.round(c.discountValue);
    return Math.max(0, Math.min(basePrice, rawSavings));
  }

  async listPlans(audience?: PlanAudience): Promise<SubscriptionPlanDto[]> {
    const plans = await this.repository.listPlans();
    return audience ? plans.filter((p) => p.audience === audience) : plans;
  }

  async createPlan(user: AuthenticatedUser, input: CreatePlanInput): Promise<SubscriptionPlanDto> {
    this.assertAdmin(user);
    const existing = await this.repository.getPlanByCode(input.code.toUpperCase());
    if (existing) {
      throw new PlatformConflictError(`Plan code '${input.code.toUpperCase()}' already exists.`);
    }
    return this.repository.createPlan(input);
  }

  async deletePlan(user: AuthenticatedUser, code: string): Promise<{ deleted: true }> {
    this.assertAdmin(user);
    const removed = await this.repository.deletePlan(code);
    if (!removed) throw new PlatformNotFoundError(`Plan not found: ${code}`);
    return { deleted: true };
  }

  async getMySubscription(user: AuthenticatedUser): Promise<SubscriptionDto | null> {
    const subscriberId =
      user.role === "INSTITUTE_ADMIN" && user.institutionId ? user.institutionId : user.id;
    return this.repository.getActiveSubscription(subscriberId);
  }

  async listMyPayments(user: AuthenticatedUser): Promise<PaymentTransactionDto[]> {
    const subscriberId =
      user.role === "INSTITUTE_ADMIN" && user.institutionId ? user.institutionId : user.id;
    return this.repository.listPaymentsBySubscriber(subscriberId);
  }

  async validateDiscount(input: ValidateDiscountInput): Promise<{
    preview: DiscountPreviewDto;
    matchedCoupon: CouponDto | null;
  }> {
    const plan = await this.repository.getPlanByCode(input.planCode);
    if (!plan) {
      throw new PlatformNotFoundError(`Subscription plan not found: ${input.planCode}`);
    }
    const originalAmountInr =
      input.billingCycle === "ANNUAL" ? plan.annualPriceInr : plan.monthlyPriceInr;

    const allCoupons = (await this.repository.listCoupons()).filter((c) =>
      this.isCouponApplicable(c, plan),
    );

    const candidates: CouponDto[] = [];

    if (input.couponCode?.trim()) {
      const codeUpper = input.couponCode.trim().toUpperCase();
      const matched = allCoupons.find((c) => c.code.toUpperCase() === codeUpper);
      if (!matched) {
        throw new Error(`Invalid or expired coupon code: ${codeUpper}`);
      }
      candidates.push(matched);
    }

    if (input.referralSource?.trim()) {
      const refUpper = input.referralSource.trim().toUpperCase();
      const refMatch = allCoupons.find(
        (c) =>
          c.discountCategory === "REFERRAL_DISCOUNT" &&
          (c.referralSource?.toUpperCase() === refUpper || c.code.toUpperCase() === refUpper),
      );
      if (refMatch) candidates.push(refMatch);
    }

    const directMatches = allCoupons.filter((c) => c.discountCategory === "DIRECT_DISCOUNT");
    candidates.push(...directMatches);

    let bestCoupon: CouponDto | null = null;
    let bestSavings = 0;

    for (const c of candidates) {
      const s = this.computeCouponSavings(c, originalAmountInr);
      if (s > bestSavings) {
        bestSavings = s;
        bestCoupon = c;
      }
    }

    const finalAmountInr = Math.max(0, originalAmountInr - bestSavings);
    const preview: DiscountPreviewDto = {
      planCode: plan.code,
      billingCycle: input.billingCycle,
      originalAmountInr,
      discountAppliedInr: bestSavings,
      finalAmountInr,
      appliedCouponCode: bestCoupon?.code ?? null,
      appliedCategory: bestCoupon?.discountCategory ?? null,
      referralSource:
        bestCoupon?.discountCategory === "REFERRAL_DISCOUNT"
          ? input.referralSource?.trim() || bestCoupon.referralSource
          : input.referralSource?.trim() || null,
      message: bestCoupon
        ? `Applied ${bestCoupon.title} (${bestCoupon.code}) saving INR ${bestSavings}.`
        : "No discount applied.",
    };

    return { preview, matchedCoupon: bestCoupon };
  }

  async checkoutPlan(
    user: AuthenticatedUser,
    input: CreateCheckoutInput,
  ): Promise<{ subscription: SubscriptionDto; payment: PaymentTransactionDto }> {
    const plan = await this.repository.getPlanByCode(input.planCode);
    if (!plan) {
      throw new PlatformNotFoundError(`Subscription plan not found: ${input.planCode}`);
    }

    if (plan.audience === "INSTITUTE") {
      if (!["INSTITUTE_ADMIN", "PLATFORM_ADMIN"].includes(user.role)) {
        throw new PlatformForbiddenError(
          "Only institute or platform administrators can activate institute plans.",
        );
      }
    }

    const { preview, matchedCoupon } = await this.validateDiscount({
      planCode: plan.code,
      billingCycle: input.billingCycle,
      couponCode: input.couponCode,
      referralSource: input.referralSource,
    });

    if (matchedCoupon) {
      await this.repository.incrementCouponUsage(matchedCoupon.id);
    }

    const subscriberId =
      plan.audience === "INSTITUTE"
        ? input.institutionId || user.institutionId || "inst-apex-medical"
        : user.id;

    const nowMs = Date.now();
    const durationDays = input.billingCycle === "ANNUAL" ? 365 : 30;
    const ids = this.repository.buildIds(input.paymentMethod);

    const subscription: SubscriptionDto = {
      id: ids.subId,
      subscriberId,
      subscriberType: plan.audience,
      planCode: plan.code,
      planName: plan.name,
      trackScope: plan.trackScope,
      billingCycle: input.billingCycle,
      status: "ACTIVE",
      originalAmountInr: preview.originalAmountInr,
      discountAppliedInr: preview.discountAppliedInr,
      appliedCouponCode: preview.appliedCouponCode,
      referralSource: preview.referralSource,
      amountPaidInr: preview.finalAmountInr,
      currency: "INR",
      startedAt: new Date(nowMs).toISOString(),
      expiresAt: new Date(nowMs + durationDays * 24 * 60 * 60 * 1000).toISOString(),
      transactionRef: ids.ref,
    };

    const payment: PaymentTransactionDto = {
      id: ids.txId,
      subscriptionId: subscription.id,
      subscriberId,
      planCode: plan.code,
      originalAmountInr: preview.originalAmountInr,
      discountAppliedInr: preview.discountAppliedInr,
      appliedCouponCode: preview.appliedCouponCode,
      referralSource: preview.referralSource,
      amountInr: preview.finalAmountInr,
      currency: "INR",
      paymentMethod: input.paymentMethod,
      status: "SUCCEEDED",
      referenceCode: ids.ref,
      createdAt: new Date(nowMs).toISOString(),
    };

    await this.repository.saveSubscription(subscription);
    await this.repository.recordPayment(payment);

    return { subscription, payment };
  }

  // Coupons CRUD
  async listCoupons(user: AuthenticatedUser): Promise<CouponDto[]> {
    const all = await this.repository.listCoupons();
    if (["INSTITUTE_ADMIN", "PLATFORM_ADMIN"].includes(user.role)) return all;
    return all.filter((c) => c.isActive);
  }

  async createCoupon(user: AuthenticatedUser, input: CreateCouponInput): Promise<CouponDto> {
    this.assertAdmin(user);
    const existing = await this.repository.getCouponByCode(input.code);
    if (existing) {
      throw new PlatformConflictError(`Coupon code '${input.code.toUpperCase()}' already exists.`);
    }
    return this.repository.createCoupon(input);
  }

  async toggleCouponStatus(
    user: AuthenticatedUser,
    id: string,
    isActive: boolean,
  ): Promise<CouponDto> {
    this.assertAdmin(user);
    const existing = await this.repository.getCouponById(id);
    if (!existing) throw new PlatformNotFoundError(`Coupon not found: ${id}`);
    return this.repository.toggleCouponStatus(id, isActive);
  }

  async deleteCoupon(user: AuthenticatedUser, id: string): Promise<{ deleted: true }> {
    this.assertAdmin(user);
    const removed = await this.repository.deleteCoupon(id);
    if (!removed) throw new PlatformNotFoundError(`Coupon not found: ${id}`);
    return { deleted: true };
  }

  // Admin Users CRUD
  async listAdminUsers(user: AuthenticatedUser): Promise<AdminUserDto[]> {
    this.assertAdmin(user);
    return this.repository.listAdminUsers();
  }

  async createAdminUser(
    user: AuthenticatedUser,
    input: AdminCreateUserInput,
  ): Promise<AdminUserDto> {
    this.assertAdmin(user);
    return this.repository.createAdminUser(input);
  }

  async deleteAdminUser(user: AuthenticatedUser, id: string): Promise<{ deleted: true }> {
    this.assertAdmin(user);
    if (user.id === id) {
      throw new PlatformForbiddenError("Cannot delete your own active administrator account.");
    }
    const existing = await this.repository.getAdminUserById(id);
    if (!existing) throw new PlatformNotFoundError(`User not found: ${id}`);
    await this.repository.deleteAdminUser(id);
    return { deleted: true };
  }

  async issuePasswordResetCode(
    user: AuthenticatedUser,
    targetUserId: string,
  ): Promise<{ resetCode: string; user: AdminUserDto }> {
    this.assertAdmin(user);
    const issued = await this.repository.issuePasswordResetCode(targetUserId);
    if (!issued) throw new PlatformNotFoundError(`User not found: ${targetUserId}`);
    return issued;
  }

  async adminResetUserPassword(
    user: AuthenticatedUser,
    targetUserId: string,
    newPassword: string,
  ): Promise<AdminUserDto> {
    this.assertAdmin(user);
    const updated = await this.repository.adminResetUserPassword(targetUserId, newPassword);
    if (!updated) throw new PlatformNotFoundError(`User not found: ${targetUserId}`);
    return updated;
  }

  async suspendAdminAccount(
    user: AuthenticatedUser,
    targetUserId: string,
  ): Promise<{ deletedSelf: boolean; adminRegistrationOpen: boolean }> {
    this.assertAdmin(user);
    const result = await this.repository.suspendAdminAccount(targetUserId, user.id);
    if (!result) throw new PlatformNotFoundError(`Administrator not found: ${targetUserId}`);
    return result;
  }

  async approveAdminUser(user: AuthenticatedUser, targetUserId: string): Promise<AdminUserDto> {
    this.assertAdmin(user);
    const updated = await this.repository.updateAdminUserStatus(targetUserId, "ACTIVE");
    if (!updated) throw new PlatformNotFoundError(`User not found: ${targetUserId}`);
    return updated;
  }

  async updateAdminUserStatus(
    user: AuthenticatedUser,
    targetUserId: string,
    status: AdminUserDto["status"],
  ): Promise<AdminUserDto> {
    this.assertAdmin(user);
    const updated = await this.repository.updateAdminUserStatus(targetUserId, status);
    if (!updated) throw new PlatformNotFoundError(`User not found: ${targetUserId}`);
    return updated;
  }

  // Admin Payments CRUD
  async listAllPayments(user: AuthenticatedUser): Promise<PaymentTransactionDto[]> {
    this.assertAdmin(user);
    return this.repository.listAllPayments();
  }

  async createAdminPayment(
    user: AuthenticatedUser,
    input: AdminCreatePaymentInput,
  ): Promise<PaymentTransactionDto> {
    this.assertAdmin(user);
    const ids = this.repository.buildIds(input.paymentMethod);
    const tx: PaymentTransactionDto = {
      id: ids.txId,
      subscriptionId: ids.subId,
      subscriberId: input.subscriberId,
      planCode: input.planCode,
      originalAmountInr: input.amountInr,
      discountAppliedInr: 0,
      appliedCouponCode: input.couponCode ?? null,
      referralSource: input.referralSource ?? null,
      amountInr: input.amountInr,
      currency: "INR",
      paymentMethod: input.paymentMethod,
      status: "SUCCEEDED",
      referenceCode: ids.ref,
      createdAt: new Date().toISOString(),
    };
    return this.repository.recordPayment(tx);
  }

  async deleteAdminPayment(user: AuthenticatedUser, id: string): Promise<{ deleted: true }> {
    this.assertAdmin(user);
    const removed = await this.repository.deletePayment(id);
    if (!removed) throw new PlatformNotFoundError(`Payment record not found: ${id}`);
    return { deleted: true };
  }

  // Branches / Institutes CRUD
  async listInstitutes(user: AuthenticatedUser): Promise<InstituteDto[]> {
    const all = await this.repository.listInstitutes();
    if (["PLATFORM_ADMIN", "INSTITUTE_ADMIN"].includes(user.role)) return all;
    if (user.institutionId) {
      return all.filter((i) => i.id === user.institutionId || i.status === "ACTIVE");
    }
    return all.filter((i) => i.status === "ACTIVE");
  }

  async onboardInstitute(
    user: AuthenticatedUser,
    input: OnboardInstituteInput,
  ): Promise<InstituteDto> {
    this.assertAdmin(user);

    const existing = await this.repository.getInstituteByCode(input.code);
    if (existing) {
      throw new PlatformConflictError(
        `Institute code '${input.code.toUpperCase()}' already exists.`,
      );
    }

    return this.repository.createInstitute(input);
  }

  async updateInstituteStatus(
    user: AuthenticatedUser,
    instituteId: string,
    status: "ACTIVE" | "SUSPENDED",
  ): Promise<InstituteDto> {
    this.assertAdmin(user);
    const existing = await this.repository.getInstituteById(instituteId);
    if (!existing) {
      throw new PlatformNotFoundError(`Institute not found: ${instituteId}`);
    }
    return this.repository.updateInstituteStatus(instituteId, status);
  }

  async deleteInstitute(user: AuthenticatedUser, instituteId: string): Promise<{ deleted: true }> {
    this.assertAdmin(user);
    const removed = await this.repository.deleteInstitute(instituteId);
    if (!removed) throw new PlatformNotFoundError(`Branch / Institute not found: ${instituteId}`);
    return { deleted: true };
  }
}
