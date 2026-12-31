import crypto from "crypto";
import type {
  AdminCreateUserInput,
  AdminUserDto,
  CouponDto,
  CreateCouponInput,
  CreatePlanInput,
  InstituteDto,
  OnboardInstituteInput,
  PaymentMethod,
  PaymentTransactionDto,
  SubscriptionDto,
  SubscriptionPlanDto,
} from "@MedPrep/api-contracts";

export interface PlatformRepository {
  listPlans(): Promise<SubscriptionPlanDto[]>;
  getPlanByCode(code: string): Promise<SubscriptionPlanDto | null>;
  createPlan(input: CreatePlanInput): Promise<SubscriptionPlanDto>;
  deletePlan(code: string): Promise<boolean>;

  getActiveSubscription(subscriberId: string): Promise<SubscriptionDto | null>;
  saveSubscription(sub: SubscriptionDto): Promise<SubscriptionDto>;
  recordPayment(tx: PaymentTransactionDto): Promise<PaymentTransactionDto>;
  listPaymentsBySubscriber(subscriberId: string): Promise<PaymentTransactionDto[]>;
  listAllPayments(): Promise<PaymentTransactionDto[]>;
  deletePayment(id: string): Promise<boolean>;

  listCoupons(): Promise<CouponDto[]>;
  getCouponById(id: string): Promise<CouponDto | null>;
  getCouponByCode(code: string): Promise<CouponDto | null>;
  createCoupon(input: CreateCouponInput): Promise<CouponDto>;
  toggleCouponStatus(id: string, isActive: boolean): Promise<CouponDto>;
  incrementCouponUsage(id: string): Promise<void>;
  deleteCoupon(id: string): Promise<boolean>;

  listAdminUsers(): Promise<AdminUserDto[]>;
  getAdminUserById(id: string): Promise<AdminUserDto | null>;
  getAdminUserByEmail(email: string): Promise<AdminUserDto | null>;
  verifyUserCredentials(email: string, password: string): Promise<AdminUserDto | null>;
  createAdminUser(
    input: AdminCreateUserInput,
    initialStatus?: AdminUserDto["status"],
    explicitId?: string,
  ): Promise<AdminUserDto>;
  updateAdminUserStatus(
    userId: string,
    status: AdminUserDto["status"],
  ): Promise<AdminUserDto | null>;
  deleteAdminUser(id: string): Promise<boolean>;
  isInitialPortalAdminSetupAvailable(): Promise<boolean>;
  markInitialPortalAdminSetupCompleted(): Promise<void>;
  updateUserPassword(email: string, newPassword: string): Promise<boolean>;
  requestPasswordReset(email: string): Promise<{ resetCode: string; user: AdminUserDto } | null>;
  issuePasswordResetCode(userId: string): Promise<{ resetCode: string; user: AdminUserDto } | null>;
  completePasswordResetWithCode(
    email: string,
    code: string,
    newPassword: string,
  ): Promise<{ ok: true; user: AdminUserDto } | { ok: false; message: string }>;
  adminResetUserPassword(userId: string, newPassword: string): Promise<AdminUserDto | null>;
  suspendAdminAccount(
    userId: string,
    actorId: string,
  ): Promise<{ deletedSelf: boolean; adminRegistrationOpen: boolean } | null>;

  listInstitutes(): Promise<InstituteDto[]>;
  getInstituteById(id: string): Promise<InstituteDto | null>;
  getInstituteByCode(code: string): Promise<InstituteDto | null>;
  createInstitute(input: OnboardInstituteInput): Promise<InstituteDto>;
  updateInstituteStatus(id: string, status: "ACTIVE" | "SUSPENDED"): Promise<InstituteDto>;
  deleteInstitute(id: string): Promise<boolean>;
}

const DEFAULT_PLANS: SubscriptionPlanDto[] = [
  {
    id: "plan-free-starter",
    code: "FREE_STARTER",
    name: "MedPrep Free Aspirant",
    audience: "STUDENT",
    trackScope: "BOTH",
    monthlyPriceInr: 0,
    annualPriceInr: 0,
    maxStudents: 1,
    features: [
      "Verified NEET-UG 2026 & IMAT 2026/27 syllabus tree tracking",
      "Starter sample notes, DPPs & diagnostic quizzes",
      "Community Help Desk & official announcements",
    ],
  },
  {
    id: "plan-neet-pro",
    code: "NEET_UG_PRO",
    name: "NEET-UG Complete Scholar",
    audience: "STUDENT",
    trackScope: "NEET_UG",
    monthlyPriceInr: 499,
    annualPriceInr: 3999,
    maxStudents: 1,
    isRecommended: true,
    features: [
      "Full 180-question NEET-UG 2026 mock test series (+4 / -1 engine)",
      "NCERT-grounded Groq AI Study Tutor & revision guidance",
      "Unlimited Physics, Chemistry & Biology DPPs and analytics",
    ],
  },
  {
    id: "plan-imat-pro",
    code: "IMAT_PRO",
    name: "IMAT EU Medical Scholar",
    audience: "STUDENT",
    trackScope: "IMAT",
    monthlyPriceInr: 699,
    annualPriceInr: 5499,
    maxStudents: 1,
    features: [
      "Full 60-question 5-option IMAT 2026/27 mocks (+1.5 / -0.4)",
      "Sectional drills for Reading, Logical Reasoning & Sciences",
      "MUR Decree 1005 grounded AI Study Tutor & score benchmarking",
    ],
  },
  {
    id: "plan-dual-pro",
    code: "DUAL_TRACK_PRO",
    name: "NEET-UG + IMAT Dual Track",
    audience: "STUDENT",
    trackScope: "BOTH",
    monthlyPriceInr: 999,
    annualPriceInr: 7999,
    maxStudents: 1,
    features: [
      "Strictly segregated dashboards & analytics for both exams",
      "Full mock banks for both 4-option NEET & 5-option IMAT",
      "Priority Community desk & unlimited AI Study Tutor",
    ],
  },
  {
    id: "plan-inst-starter",
    code: "INSTITUTE_STARTER",
    name: "Institute Cohort License (Up to 250 Learners)",
    audience: "INSTITUTE",
    trackScope: "BOTH",
    monthlyPriceInr: 7999,
    annualPriceInr: 79999,
    maxStudents: 250,
    features: [
      "Dedicated coaching institute tenant & batch management",
      "50-question bulk authoring & Groq AI Faculty Review Queue",
      "Cohort weakness analytics & watermarked resource delivery",
    ],
  },
  {
    id: "plan-inst-growth",
    code: "INSTITUTE_GROWTH",
    name: "Institute Enterprise Scale (Up to 2,000 Learners)",
    audience: "INSTITUTE",
    trackScope: "BOTH",
    monthlyPriceInr: 19999,
    annualPriceInr: 199999,
    maxStudents: 2000,
    isRecommended: true,
    features: [
      "Multi-batch tenant isolation & unlimited faculty seats",
      "Scheduled calendar windows & cohort performance reporting",
      "Dedicated onboarding support & audit readiness",
    ],
  },
];

export class InMemoryPlatformRepository implements PlatformRepository {
  private plans = new Map<string, SubscriptionPlanDto>();
  private subscriptions = new Map<string, SubscriptionDto>();
  private payments: PaymentTransactionDto[] = [];
  private coupons = new Map<string, CouponDto>();
  private adminUsers = new Map<string, AdminUserDto>();
  private passwordHashes = new Map<string, string>();
  private resetRequests = new Set<string>();
  private resetCodes = new Map<string, { codeHash: string; attempts: number }>();
  private institutes = new Map<string, InstituteDto>();
  private initialPortalAdminSetupCompleted = false;

  private generateFormattedResetCode(): string {
    const raw = crypto.randomBytes(4).toString("hex").toUpperCase();
    return `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
  }

  private toSafeUserDto(user: AdminUserDto): AdminUserDto {
    const key = user.email.toLowerCase();
    return {
      ...user,
      passwordResetRequested: this.resetRequests.has(key),
      hasActiveResetCode: this.resetCodes.has(key),
    };
  }

  private hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString("hex");
    const derived = crypto.scryptSync(password, salt, 32).toString("hex");
    return `${salt}:${derived}`;
  }

  private verifyHash(password: string, stored: string): boolean {
    const [salt, keyHex] = stored.split(":");
    if (!salt || !keyHex) return false;
    const derived = crypto.scryptSync(password, salt, 32);
    const keyBuf = Buffer.from(keyHex, "hex");
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  }

  constructor() {
    for (const plan of DEFAULT_PLANS) {
      this.plans.set(plan.code, plan);
    }

    const now = new Date().toISOString();
    const apex: InstituteDto = {
      id: "inst-apex-medical",
      name: "Apex Medical Academy",
      code: "APEX_MED",
      city: "New Delhi",
      country: "India",
      adminEmail: "admin@apex.medprep.app",
      supportedTracks: "BOTH",
      seatLimit: 500,
      enrolledStudents: 174,
      status: "ACTIVE",
      createdAt: now,
    };
    this.institutes.set(apex.id, apex);

    const demoInstSub: SubscriptionDto = {
      id: "sub-apex-initial",
      subscriberId: "inst-apex-medical",
      subscriberType: "INSTITUTE",
      planCode: "INSTITUTE_STARTER",
      planName: "Institute Cohort License (Up to 250 Learners)",
      trackScope: "BOTH",
      billingCycle: "ANNUAL",
      status: "ACTIVE",
      originalAmountInr: 79999,
      discountAppliedInr: 0,
      appliedCouponCode: null,
      referralSource: null,
      amountPaidInr: 79999,
      currency: "INR",
      startedAt: now,
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      transactionRef: "TXN-APEX-SEED-2026",
    };
    this.subscriptions.set("inst-apex-medical", demoInstSub);

    const seedPayments: PaymentTransactionDto[] = [
      {
        id: "pay-apex-seed-01",
        subscriptionId: "sub-apex-initial",
        subscriberId: "inst-apex-medical",
        planCode: "INSTITUTE_STARTER",
        originalAmountInr: 79999,
        discountAppliedInr: 0,
        appliedCouponCode: null,
        referralSource: null,
        amountInr: 79999,
        currency: "INR",
        paymentMethod: "INVOICE",
        status: "SUCCEEDED",
        referenceCode: "TXN-APEX-SEED-2026",
        createdAt: now,
      },
    ];
    this.payments.push(...seedPayments);

    const seedCoupons: CouponDto[] = [
      {
        id: "cpn-medprep20",
        code: "MEDPREP20",
        title: "20% Off Exam Scholar Coupon",
        discountCategory: "COUPON_CODE",
        discountType: "PERCENTAGE",
        discountValue: 20,
        referralSource: null,
        applicableAudience: "STUDENT",
        applicablePlanCode: null,
        maxUses: 500,
        usedCount: 12,
        expiresAt: null,
        isActive: true,
        createdAt: now,
      },
      {
        id: "cpn-direct500",
        code: "DIRECT500",
        title: "Direct INR 500 Early-Bird Scholarship",
        discountCategory: "DIRECT_DISCOUNT",
        discountType: "FIXED_INR",
        discountValue: 500,
        referralSource: null,
        applicableAudience: "STUDENT",
        applicablePlanCode: "DUAL_TRACK_PRO",
        maxUses: null,
        usedCount: 0,
        expiresAt: null,
        isActive: true,
        createdAt: now,
      },
      {
        id: "cpn-apexref15",
        code: "APEXREF15",
        title: "Partner Referral 15% Discount",
        discountCategory: "REFERRAL_DISCOUNT",
        discountType: "PERCENTAGE",
        discountValue: 15,
        referralSource: "APEX2026",
        applicableAudience: "ALL",
        applicablePlanCode: null,
        maxUses: 1000,
        usedCount: 4,
        expiresAt: null,
        isActive: true,
        createdAt: now,
      },
    ];
    for (const c of seedCoupons) {
      this.coupons.set(c.id, c);
    }

    // Only seed demo accounts during automated unit/integration tests;
    // never show defaulted users in development or production.
    if (process.env.NODE_ENV === "test") {
      const seedUsers: AdminUserDto[] = [
        {
          id: "usr-demo-neet",
          fullName: "NEET Aspirant (Rahul)",
          email: "neet.aspirant@medprep.app",
          role: "STUDENT",
          examTracks: ["NEET_UG"],
          institutionId: null,
          status: "ACTIVE",
          createdAt: now,
        },
        {
          id: "usr-demo-imat",
          fullName: "IMAT Aspirant (Marco)",
          email: "imat.aspirant@medprep.app",
          role: "STUDENT",
          examTracks: ["IMAT"],
          institutionId: null,
          status: "ACTIVE",
          createdAt: now,
        },
        {
          id: "usr-demo-faculty",
          fullName: "Dr. Ananya Sharma (Faculty)",
          email: "faculty@apex.medprep.app",
          role: "FACULTY",
          examTracks: ["NEET_UG", "IMAT"],
          institutionId: "inst-apex-medical",
          status: "ACTIVE",
          createdAt: now,
        },
        {
          id: "usr-demo-consultant",
          fullName: "Priya Nair (Consultant Agent)",
          email: "consultant@medprep.app",
          role: "CONSULTANT_AGENT",
          examTracks: ["NEET_UG", "IMAT"],
          institutionId: "inst-apex-medical",
          referralCode: "APEX2026",
          status: "ACTIVE",
          createdAt: now,
        },
        {
          id: "usr-demo-admin",
          fullName: "Platform & Academic Admin",
          email: "admin@medprep.app",
          role: "PLATFORM_ADMIN",
          examTracks: ["NEET_UG", "IMAT"],
          institutionId: "inst-apex-medical",
          status: "ACTIVE",
          createdAt: now,
        },
      ];
      for (const u of seedUsers) {
        this.adminUsers.set(u.id, u);
        this.passwordHashes.set(u.email.toLowerCase(), this.hashPassword("MedPrep@2026"));
      }
    }
  }

  async listPlans(): Promise<SubscriptionPlanDto[]> {
    return Array.from(this.plans.values());
  }

  async getPlanByCode(code: string): Promise<SubscriptionPlanDto | null> {
    return this.plans.get(code) || null;
  }

  async createPlan(input: CreatePlanInput): Promise<SubscriptionPlanDto> {
    const code = input.code.toUpperCase();
    const created: SubscriptionPlanDto = {
      id: `plan-${crypto.randomUUID().slice(0, 8)}`,
      code,
      name: input.name,
      audience: input.audience,
      trackScope: input.trackScope,
      monthlyPriceInr: input.monthlyPriceInr,
      annualPriceInr: input.annualPriceInr,
      maxStudents: input.maxStudents ?? null,
      features: input.features,
    };
    this.plans.set(code, created);
    return created;
  }

  async deletePlan(code: string): Promise<boolean> {
    return this.plans.delete(code.toUpperCase());
  }

  async getActiveSubscription(subscriberId: string): Promise<SubscriptionDto | null> {
    return this.subscriptions.get(subscriberId) || null;
  }

  async saveSubscription(sub: SubscriptionDto): Promise<SubscriptionDto> {
    this.subscriptions.set(sub.subscriberId, sub);
    return sub;
  }

  async recordPayment(tx: PaymentTransactionDto): Promise<PaymentTransactionDto> {
    this.payments.unshift(tx);
    return tx;
  }

  async listPaymentsBySubscriber(subscriberId: string): Promise<PaymentTransactionDto[]> {
    return this.payments.filter((p) => p.subscriberId === subscriberId);
  }

  async listAllPayments(): Promise<PaymentTransactionDto[]> {
    return [...this.payments];
  }

  async deletePayment(id: string): Promise<boolean> {
    const before = this.payments.length;
    this.payments = this.payments.filter((p) => p.id !== id);
    return this.payments.length < before;
  }

  async listCoupons(): Promise<CouponDto[]> {
    return Array.from(this.coupons.values()).reverse();
  }

  async getCouponById(id: string): Promise<CouponDto | null> {
    return this.coupons.get(id) || null;
  }

  async getCouponByCode(code: string): Promise<CouponDto | null> {
    const normalized = code.trim().toUpperCase();
    for (const c of this.coupons.values()) {
      if (c.code.toUpperCase() === normalized) return c;
    }
    return null;
  }

  async createCoupon(input: CreateCouponInput): Promise<CouponDto> {
    const item: CouponDto = {
      id: `cpn-${crypto.randomUUID().slice(0, 8)}`,
      code: input.code.toUpperCase(),
      title: input.title,
      discountCategory: input.discountCategory,
      discountType: input.discountType,
      discountValue: input.discountValue,
      referralSource: input.referralSource?.trim() || null,
      applicableAudience: input.applicableAudience,
      applicablePlanCode: input.applicablePlanCode?.trim() || null,
      maxUses: input.maxUses ?? null,
      usedCount: 0,
      expiresAt: input.expiresAt?.trim() || null,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    this.coupons.set(item.id, item);
    return item;
  }

  async toggleCouponStatus(id: string, isActive: boolean): Promise<CouponDto> {
    const existing = this.coupons.get(id);
    if (!existing) throw new Error(`Coupon not found: ${id}`);
    const updated = { ...existing, isActive };
    this.coupons.set(id, updated);
    return updated;
  }

  async incrementCouponUsage(id: string): Promise<void> {
    const existing = this.coupons.get(id);
    if (existing) {
      this.coupons.set(id, { ...existing, usedCount: existing.usedCount + 1 });
    }
  }

  async deleteCoupon(id: string): Promise<boolean> {
    return this.coupons.delete(id);
  }

  async listAdminUsers(): Promise<AdminUserDto[]> {
    return Array.from(this.adminUsers.values())
      .reverse()
      .map((u) => this.toSafeUserDto(u));
  }

  async getAdminUserById(id: string): Promise<AdminUserDto | null> {
    const found = this.adminUsers.get(id);
    return found ? this.toSafeUserDto(found) : null;
  }

  async getAdminUserByEmail(email: string): Promise<AdminUserDto | null> {
    const normalized = email.trim().toLowerCase();
    for (const u of this.adminUsers.values()) {
      if (u.email.toLowerCase() === normalized) return this.toSafeUserDto(u);
    }
    return null;
  }

  async verifyUserCredentials(email: string, password: string): Promise<AdminUserDto | null> {
    const normalized = email.trim().toLowerCase();
    const user = await this.getAdminUserByEmail(normalized);
    if (!user || user.status === "SUSPENDED") return null;
    const storedHash = this.passwordHashes.get(normalized);
    if (!storedHash) return null;
    return this.verifyHash(password, storedHash) ? user : null;
  }

  async createAdminUser(
    input: AdminCreateUserInput,
    initialStatus: AdminUserDto["status"] = "ACTIVE",
    explicitId?: string,
  ): Promise<AdminUserDto> {
    const emailLower = input.email.trim().toLowerCase();
    const existing = await this.getAdminUserByEmail(emailLower);
    if (existing) {
      throw new Error(`An account with email '${emailLower}' already exists.`);
    }

    const id = explicitId || crypto.randomUUID();
    const generatedRef =
      input.role === "CONSULTANT_AGENT"
        ? input.referralCode?.trim().toUpperCase() || `REF_${id.slice(-4).toUpperCase()}`
        : input.referralCode?.trim().toUpperCase() || null;

    const item: AdminUserDto = {
      id,
      fullName: input.fullName,
      email: emailLower,
      role: input.role,
      examTracks: input.examTrack === "BOTH" ? ["NEET_UG", "IMAT"] : [input.examTrack],
      institutionId: input.institutionId ?? (input.role === "STUDENT" ? null : "inst-apex-medical"),
      referralCode: generatedRef,
      status: initialStatus,
      createdAt: new Date().toISOString(),
    };
    this.adminUsers.set(item.id, item);
    this.passwordHashes.set(emailLower, this.hashPassword(input.password || "MedPrep@2026"));
    return this.toSafeUserDto(item);
  }

  async updateAdminUserStatus(
    userId: string,
    status: AdminUserDto["status"],
  ): Promise<AdminUserDto | null> {
    const user = this.adminUsers.get(userId);
    if (!user) return null;
    const updated: AdminUserDto = { ...user, status };
    this.adminUsers.set(userId, updated);
    return this.toSafeUserDto(updated);
  }

  async deleteAdminUser(id: string): Promise<boolean> {
    const target = this.adminUsers.get(id);
    if (target) {
      const emailKey = target.email.toLowerCase();
      this.passwordHashes.delete(emailKey);
      this.resetRequests.delete(emailKey);
      this.resetCodes.delete(emailKey);
      if (
        (target.role === "PLATFORM_ADMIN" || target.role === "INSTITUTE_ADMIN") &&
        target.id !== "usr-demo-admin"
      ) {
        this.initialPortalAdminSetupCompleted = false;
      }
    }
    return this.adminUsers.delete(id);
  }

  async isInitialPortalAdminSetupAvailable(): Promise<boolean> {
    return !this.initialPortalAdminSetupCompleted;
  }

  async markInitialPortalAdminSetupCompleted(): Promise<void> {
    this.initialPortalAdminSetupCompleted = true;
  }

  async updateUserPassword(email: string, newPassword: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    const user = await this.getAdminUserByEmail(normalized);
    if (!user || user.status === "SUSPENDED") return false;
    this.passwordHashes.set(normalized, this.hashPassword(newPassword));
    this.resetRequests.delete(normalized);
    this.resetCodes.delete(normalized);
    return true;
  }

  async requestPasswordReset(
    email: string,
  ): Promise<{ resetCode: string; user: AdminUserDto } | null> {
    const normalized = email.trim().toLowerCase();
    const user = await this.getAdminUserByEmail(normalized);
    if (!user || user.status === "SUSPENDED") return null;
    const resetCode = this.generateFormattedResetCode();
    this.resetRequests.add(normalized);
    this.resetCodes.set(normalized, { codeHash: this.hashPassword(resetCode), attempts: 0 });
    return { resetCode, user: this.toSafeUserDto(user) };
  }

  async issuePasswordResetCode(
    userId: string,
  ): Promise<{ resetCode: string; user: AdminUserDto } | null> {
    const user = this.adminUsers.get(userId);
    if (!user || user.status === "SUSPENDED") return null;
    const normalized = user.email.toLowerCase();
    const resetCode = this.generateFormattedResetCode();
    this.resetRequests.add(normalized);
    this.resetCodes.set(normalized, { codeHash: this.hashPassword(resetCode), attempts: 0 });
    return { resetCode, user: this.toSafeUserDto(user) };
  }

  async completePasswordResetWithCode(
    email: string,
    code: string,
    newPassword: string,
  ): Promise<{ ok: true; user: AdminUserDto } | { ok: false; message: string }> {
    const normalized = email.trim().toLowerCase();
    const user = await this.getAdminUserByEmail(normalized);
    if (!user || user.status === "SUSPENDED") {
      return { ok: false, message: "No active account found for that email address." };
    }
    const entry = this.resetCodes.get(normalized);
    if (!entry) {
      return { ok: false, message: "No active reset code found. Please request a new reset code." };
    }
    const normalizedCode = code.trim().toUpperCase();
    if (!this.verifyHash(normalizedCode, entry.codeHash)) {
      entry.attempts += 1;
      if (entry.attempts >= 5) {
        this.resetCodes.delete(normalized);
        return {
          ok: false,
          message: "Reset code invalidated after 5 failed attempts. Please request a new code.",
        };
      }
      return {
        ok: false,
        message: `Invalid reset code. ${5 - entry.attempts} attempt(s) remaining.`,
      };
    }

    this.passwordHashes.set(normalized, this.hashPassword(newPassword));
    this.resetRequests.delete(normalized);
    this.resetCodes.delete(normalized);
    return { ok: true, user: this.toSafeUserDto(user) };
  }

  async adminResetUserPassword(userId: string, newPassword: string): Promise<AdminUserDto | null> {
    const user = this.adminUsers.get(userId);
    if (!user || user.status === "SUSPENDED") return null;
    const normalized = user.email.toLowerCase();
    this.passwordHashes.set(normalized, this.hashPassword(newPassword));
    this.resetRequests.delete(normalized);
    this.resetCodes.delete(normalized);
    return this.toSafeUserDto(user);
  }

  async suspendAdminAccount(
    userId: string,
    actorId: string,
  ): Promise<{ deletedSelf: boolean; adminRegistrationOpen: boolean } | null> {
    const target = this.adminUsers.get(userId);
    if (!target) return null;
    if (target.role !== "PLATFORM_ADMIN" && target.role !== "INSTITUTE_ADMIN") {
      throw new Error("Only administrator accounts can be suspended via this endpoint.");
    }
    await this.deleteAdminUser(userId);
    const hasEnrolledPlatformAdmin = Array.from(this.adminUsers.values()).some(
      (u) =>
        (u.role === "PLATFORM_ADMIN" || u.role === "INSTITUTE_ADMIN") &&
        u.id !== "usr-demo-admin",
    );
    if (!hasEnrolledPlatformAdmin) {
      this.initialPortalAdminSetupCompleted = false;
    }
    return {
      deletedSelf: actorId === userId,
      adminRegistrationOpen: !this.initialPortalAdminSetupCompleted,
    };
  }

  async listInstitutes(): Promise<InstituteDto[]> {
    return Array.from(this.institutes.values()).reverse();
  }

  async getInstituteById(id: string): Promise<InstituteDto | null> {
    return this.institutes.get(id) || null;
  }

  async getInstituteByCode(code: string): Promise<InstituteDto | null> {
    const normalized = code.trim().toUpperCase();
    for (const inst of this.institutes.values()) {
      if (inst.code.toUpperCase() === normalized) return inst;
    }
    return null;
  }

  async createInstitute(input: OnboardInstituteInput): Promise<InstituteDto> {
    const created: InstituteDto = {
      id: `inst-${crypto.randomUUID().slice(0, 8)}`,
      name: input.name,
      code: input.code.toUpperCase(),
      city: input.city,
      country: input.country,
      adminEmail: input.adminEmail,
      supportedTracks: input.supportedTracks,
      seatLimit: input.seatLimit,
      enrolledStudents: 0,
      status: "ACTIVE",
      createdAt: new Date().toISOString(),
    };
    this.institutes.set(created.id, created);
    return created;
  }

  async updateInstituteStatus(id: string, status: "ACTIVE" | "SUSPENDED"): Promise<InstituteDto> {
    const existing = this.institutes.get(id);
    if (!existing) {
      throw new Error(`Institute not found: ${id}`);
    }
    const updated: InstituteDto = { ...existing, status };
    this.institutes.set(id, updated);
    return updated;
  }

  async deleteInstitute(id: string): Promise<boolean> {
    return this.institutes.delete(id);
  }

  buildIds(paymentMethod: PaymentMethod): {
    subId: string;
    txId: string;
    ref: string;
  } {
    const suffix = crypto.randomUUID().slice(0, 8).toUpperCase();
    return {
      subId: `sub-${suffix.toLowerCase()}`,
      txId: `pay-${suffix.toLowerCase()}`,
      ref: `MP-${paymentMethod}-${suffix}`,
    };
  }
}

let sharedPlatformRepo: InMemoryPlatformRepository | null = null;

export function getPlatformRepository(): InMemoryPlatformRepository {
  if (!sharedPlatformRepo) {
    sharedPlatformRepo = new InMemoryPlatformRepository();
  }
  return sharedPlatformRepo;
}
