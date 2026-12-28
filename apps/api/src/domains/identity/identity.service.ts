import {
  AdminCreateUserInput,
  AdminUserDto,
  AuthLoginResponseDto,
  CurrentUserDto,
  DeleteOwnAccountInput,
  ExamAccessDto,
  ForgotPasswordRequestInput,
  LoginCredentialsInput,
  PortalSignupInput,
  ResetPasswordWithCodeInput,
  ResetPortalPasswordInput,
  SelectExamTrackInput,
  SwitchExamYearInput,
  UpdateProfileInput,
  ExamTrackCode,
} from "@MedPrep/api-contracts";
import { IdentityRepository, getIdentityRepository } from "./identity.repository";
import { getPlatformRepository } from "../platform/platform.repository";
import { logger } from "../../infrastructure/logging/logger";

export class IdentityService {
  constructor(private readonly repository: IdentityRepository = getIdentityRepository()) {}

  async authenticateWithCredentials(input: LoginCredentialsInput): Promise<AuthLoginResponseDto> {
    const platformRepo = getPlatformRepository();
    const matched = await platformRepo.verifyUserCredentials(input.email, input.password);
    if (!matched) {
      throw new Error("Invalid email or password.");
    }
    const dto = await this.getCurrentUser(matched.id, matched.email);
    return { token: matched.id, user: dto };
  }

  async registerManagedUser(input: AdminCreateUserInput): Promise<AdminUserDto> {
    const platformRepo = getPlatformRepository();
    return platformRepo.createAdminUser(input);
  }

  async getPortalAdminSetupStatus(): Promise<{ adminSetupAvailable: boolean }> {
    const platformRepo = getPlatformRepository();
    const adminSetupAvailable = await platformRepo.isInitialPortalAdminSetupAvailable();
    return { adminSetupAvailable };
  }

  async registerPortalAccount(input: PortalSignupInput): Promise<AuthLoginResponseDto> {
    const platformRepo = getPlatformRepository();
    if (input.role === "PLATFORM_ADMIN") {
      const available = await platformRepo.isInitialPortalAdminSetupAvailable();
      if (!available) {
        throw new Error(
          "Initial Administrator setup has already been completed and is now disabled.",
        );
      }
    }

    const created = await platformRepo.createAdminUser(
      {
        fullName: input.fullName,
        email: input.email,
        password: input.password,
        role: input.role,
        examTrack: input.examTrack,
        institutionId: input.role === "STUDENT" ? null : "inst-apex-medical",
        referralCode: input.referralCode ?? null,
      },
      input.role === "PLATFORM_ADMIN" ? "ACTIVE" : "PENDING",
    );

    if (input.role === "PLATFORM_ADMIN") {
      await platformRepo.markInitialPortalAdminSetupCompleted();
    }

    const dto = await this.getCurrentUser(created.id, created.email);
    return { token: created.id, user: dto };
  }

  async deleteOwnAccount(input: DeleteOwnAccountInput): Promise<{ deleted: true }> {
    const platformRepo = getPlatformRepository();
    const matched = await platformRepo.verifyUserCredentials(input.email, input.password);
    if (!matched) {
      throw new Error("Invalid email or password. Account deletion cancelled.");
    }
    await platformRepo.deleteAdminUser(matched.id);
    return { deleted: true };
  }

  async requestPasswordReset(
    input: ForgotPasswordRequestInput,
  ): Promise<{ requested: true; resetCode: string; user: AdminUserDto }> {
    const platformRepo = getPlatformRepository();
    const res = await platformRepo.requestPasswordReset(input.email);
    if (!res) {
      throw new Error("No active account found for that email address.");
    }
    return { requested: true, resetCode: res.resetCode, user: res.user };
  }

  async completePasswordResetWithCode(
    input: ResetPasswordWithCodeInput,
  ): Promise<{ updated: true; user: AdminUserDto }> {
    const platformRepo = getPlatformRepository();
    const res = await platformRepo.completePasswordResetWithCode(
      input.email,
      input.code,
      input.newPassword,
    );
    if (!res.ok) {
      throw new Error(res.message);
    }
    return { updated: true, user: res.user };
  }

  async resetPortalPassword(input: ResetPortalPasswordInput): Promise<{ updated: true }> {
    const platformRepo = getPlatformRepository();
    const ok = await platformRepo.updateUserPassword(input.email, input.newPassword);
    if (!ok) {
      throw new Error("No active account found for that email address.");
    }
    return { updated: true };
  }

  /**
   * Resolves the current user's profile, memberships, and active exam tracks.
   * Auto-provisions a baseline profile record on first login if not yet established.
   */
  async getCurrentUser(
    userId: string,
    email: string = "",
    fallbackRole?: CurrentUserDto["role"],
  ): Promise<CurrentUserDto> {
    const registered = await getPlatformRepository().getAdminUserById(userId);
    let profile = await this.repository.getProfileById(userId);

    if (!profile) {
      logger.info(
        { userId, email: registered?.email || email },
        "First-time user detected. Provisioning profile",
      );
      profile = await this.repository.upsertProfile({
        id: userId,
        email: registered?.email || email || `${userId}@placeholder.local`,
        full_name: registered?.fullName ?? null,
        account_status: "ACTIVE",
      });
    }

    const [accesses, memberships] = await Promise.all([
      this.repository.getLearnerExamAccesses(userId),
      this.repository.getInstitutionMemberships(userId),
    ]);

    const activeTracks =
      registered && accesses.length === 0
        ? registered.examTracks
        : Array.from(new Set(accesses.map((a) => a.exam_track_code)));

    const examAccessesDto: ExamAccessDto[] =
      accesses.length > 0
        ? accesses.map((a) => ({
            id: a.id,
            profileId: a.profile_id,
            examTrackId: a.exam_track_id,
            examTrackCode: a.exam_track_code,
            examVersionId: a.exam_version_id,
            examYear: a.exam_year,
            accessSource: a.source_type,
            institutionId: a.institution_id,
            status: a.is_active ? "ACTIVE" : "SUSPENDED",
            validFrom: a.created_at,
            validUntil: null,
          }))
        : (registered?.examTracks || []).map((trk) => ({
            id: `acc-${userId}-${trk.toLowerCase()}`,
            profileId: userId,
            examTrackId: trk === "NEET_UG" ? "trk-neet-ug-001" : "trk-imat-002",
            examTrackCode: trk,
            examVersionId: trk === "NEET_UG" ? "ver-neet-2026" : "ver-imat-2026",
            examYear: 2026,
            accessSource: registered?.role === "STUDENT" ? "PERSONAL" : "INSTITUTION",
            institutionId: registered?.institutionId ?? null,
            status: "ACTIVE",
            validFrom: registered?.createdAt || new Date().toISOString(),
            validUntil: null,
          }));

    const activeMembershipRole = memberships.find((m) => m.status === "ACTIVE")?.role;
    const role: CurrentUserDto["role"] =
      registered?.role ||
      (userId === "usr-demo-admin"
        ? "PLATFORM_ADMIN"
        : fallbackRole || activeMembershipRole || "STUDENT");

    return {
      id: profile.id,
      email: registered?.email || profile.email,
      fullName: registered?.fullName || profile.full_name,
      phone: null,
      avatarPath: null,
      preferredInterfaceLanguage: "en",
      role,
      referralCode: registered?.referralCode ?? null,
      status: registered?.status || profile.account_status,
      activeTracks,
      examAccesses: examAccessesDto,
      memberships: memberships.map((m) => ({
        id: m.id,
        institutionId: m.institution_id,
        institutionName: m.institution_name,
        institutionSlug: m.institution_slug,
        role: m.role,
        status: m.status,
        joinedAt: m.created_at,
      })),
    };
  }

  /**
   * Updates profile details (e.g. Full Name, Preferred Language)
   */
  async updateProfile(userId: string, input: UpdateProfileInput): Promise<CurrentUserDto> {
    let existing = await this.repository.getProfileById(userId);
    if (!existing) {
      await this.getCurrentUser(userId);
      existing = await this.repository.getProfileById(userId);
    }

    await this.repository.updateProfile(userId, {
      full_name: input.fullName ?? existing?.full_name,
    });

    return this.getCurrentUser(userId, existing?.email);
  }

  /**
   * Enrolls or switches the student into an exam track (NEET-UG or IMAT)
   * Enforces dual-track isolation and versioned exam requirements.
   */
  async selectExamTrack(
    userId: string,
    input: SelectExamTrackInput,
    institutionId: string | null = null,
  ): Promise<ExamAccessDto> {
    const track = await this.repository.getExamTrackByCode(input.trackCode);
    if (!track) {
      throw new Error(`Unsupported or inactive examination track: ${input.trackCode}`);
    }

    const version = await this.repository.getExamVersionByTrackAndYear(track.id, input.examYear);
    if (!version) {
      throw new Error(
        `No approved examination version found for track ${input.trackCode} in year ${input.examYear}`,
      );
    }

    // Ensure learner profile exists
    await this.getCurrentUser(userId);

    // Check if user already has an active access record for this track
    const existingAccesses = await this.repository.getLearnerExamAccesses(userId);
    const existingTrackAccess = existingAccesses.find(
      (a) => a.exam_track_id === track.id && a.institution_id === (institutionId ?? null),
    );

    let accessRecord;
    if (existingTrackAccess) {
      // Update existing record to new year / version
      accessRecord = await this.repository.updateLearnerExamAccess(existingTrackAccess.id, {
        exam_version_id: version.id,
        is_active: true,
      });
    } else {
      // Create new record
      accessRecord = await this.repository.createLearnerExamAccess({
        profile_id: userId,
        exam_track_id: track.id,
        exam_version_id: version.id,
        source_type: institutionId ? "INSTITUTION" : "PERSONAL",
        institution_id: institutionId ?? null,
        is_active: true,
      });
    }

    logger.info(
      { userId, trackCode: input.trackCode, examYear: input.examYear, accessId: accessRecord.id },
      "Learner exam access established",
    );

    return {
      id: accessRecord.id,
      profileId: accessRecord.profile_id,
      examTrackId: accessRecord.exam_track_id,
      examTrackCode: input.trackCode,
      examVersionId: version.id,
      examYear: version.exam_year,
      accessSource: accessRecord.source_type,
      institutionId: accessRecord.institution_id,
      status: accessRecord.is_active ? "ACTIVE" : "SUSPENDED",
      validFrom: accessRecord.created_at,
      validUntil: null,
    };
  }

  /**
   * Fetches all active exam accesses for the student.
   */
  async getExamAccesses(userId: string): Promise<ExamAccessDto[]> {
    const accesses = await this.repository.getLearnerExamAccesses(userId);
    return accesses.map((a) => ({
      id: a.id,
      profileId: a.profile_id,
      examTrackId: a.exam_track_id,
      examTrackCode: a.exam_track_code,
      examVersionId: a.exam_version_id,
      examYear: a.exam_year,
      accessSource: a.source_type,
      institutionId: a.institution_id,
      status: a.is_active ? "ACTIVE" : "SUSPENDED",
      validFrom: a.created_at,
      validUntil: null,
    }));
  }

  /**
   * Switches the exam target year for an existing access record (e.g. 2026 to 2027)
   */
  async switchExamYear(
    userId: string,
    accessId: string,
    input: SwitchExamYearInput,
  ): Promise<ExamAccessDto> {
    const existingAccesses = await this.repository.getLearnerExamAccesses(userId);
    const targetAccess = existingAccesses.find((a) => a.id === accessId);

    if (!targetAccess) {
      throw new Error(`Learner exam access not found or access denied for ID: ${accessId}`);
    }

    const version = await this.repository.getExamVersionByTrackAndYear(
      targetAccess.exam_track_id,
      input.examYear,
    );
    if (!version) {
      throw new Error(
        `No approved version found for track ${targetAccess.exam_track_code} in year ${input.examYear}`,
      );
    }

    const updated = await this.repository.updateLearnerExamAccess(accessId, {
      exam_version_id: version.id,
    });

    return {
      id: updated.id,
      profileId: updated.profile_id,
      examTrackId: updated.exam_track_id,
      examTrackCode: targetAccess.exam_track_code,
      examVersionId: version.id,
      examYear: version.exam_year,
      accessSource: updated.source_type,
      institutionId: updated.institution_id,
      status: updated.is_active ? "ACTIVE" : "SUSPENDED",
      validFrom: updated.created_at,
      validUntil: null,
    };
  }
}
