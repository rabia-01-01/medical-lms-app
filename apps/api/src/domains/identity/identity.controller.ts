import { Request, Response } from "express";
import { IdentityService } from "./identity.service";
import {
  AdminCreateUserSchema,
  DeleteOwnAccountSchema,
  ForgotPasswordRequestSchema,
  LoginCredentialsSchema,
  PortalSignupSchema,
  ResetPasswordWithCodeSchema,
  ResetPortalPasswordSchema,
  SelectExamTrackSchema,
  SwitchExamYearSchema,
  UpdateProfileSchema,
  ApiResponse,
  CurrentUserDto,
  ExamAccessDto,
} from "@MedPrep/api-contracts";

export class IdentityController {
  constructor(private readonly identityService: IdentityService = new IdentityService()) {}

  login = async (req: Request, res: Response): Promise<void> => {
    try {
      const parsed = LoginCredentialsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid email or password",
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const session = await this.identityService.authenticateWithCredentials(parsed.data);
      res.status(200).json({
        success: true,
        data: session,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      res.status(401).json({
        success: false,
        error: {
          code: "INVALID_CREDENTIALS",
          message: err instanceof Error ? err.message : "Invalid email or password",
        },
        timestamp: new Date().toISOString(),
      });
    }
  };

  setupStatus = async (_req: Request, res: Response): Promise<void> => {
    const status = await this.identityService.getPortalAdminSetupStatus();
    res.status(200).json({
      success: true,
      data: status,
      timestamp: new Date().toISOString(),
    });
  };

  portalSignup = async (req: Request, res: Response): Promise<void> => {
    try {
      const parsed = PortalSignupSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid registration details",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const session = await this.identityService.registerPortalAccount(parsed.data);
      res.status(201).json({
        success: true,
        data: session,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Registration failed";
      const status = message.toLowerCase().includes("already been completed")
        ? 403
        : message.toLowerCase().includes("already exists")
          ? 409
          : 400;
      res.status(status).json({
        success: false,
        error: { code: "SIGNUP_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  deleteOwnAccount = async (req: Request, res: Response): Promise<void> => {
    try {
      const parsed = DeleteOwnAccountSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid credentials",
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const result = await this.identityService.deleteOwnAccount(parsed.data);
      res.status(200).json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      res.status(401).json({
        success: false,
        error: {
          code: "DELETE_ACCOUNT_FAILED",
          message: err instanceof Error ? err.message : "Account deletion failed",
        },
        timestamp: new Date().toISOString(),
      });
    }
  };

  forgotPassword = async (req: Request, res: Response): Promise<void> => {
    try {
      const parsed = ForgotPasswordRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Valid email address is required",
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const result = await this.identityService.requestPasswordReset(parsed.data);
      res.status(200).json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      res.status(404).json({
        success: false,
        error: {
          code: "USER_NOT_FOUND",
          message: err instanceof Error ? err.message : "No active account found",
        },
        timestamp: new Date().toISOString(),
      });
    }
  };

  resetPortalPassword = async (req: Request, res: Response): Promise<void> => {
    try {
      if (typeof req.body?.code === "string") {
        const parsedCode = ResetPasswordWithCodeSchema.safeParse(req.body);
        if (!parsedCode.success) {
          res.status(400).json({
            success: false,
            error: {
              code: "VALIDATION_FAILED",
              message: parsedCode.error.issues[0]?.message || "Invalid reset code payload",
            },
            timestamp: new Date().toISOString(),
          });
          return;
        }
        const result = await this.identityService.completePasswordResetWithCode(parsedCode.data);
        res.status(200).json({
          success: true,
          data: result,
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const parsed = ResetPortalPasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid password reset details",
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const result = await this.identityService.resetPortalPassword(parsed.data);
      res.status(200).json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Password reset failed";
      const status =
        typeof req.body?.code === "string" ||
        msg.toLowerCase().includes("reset code") ||
        msg.toLowerCase().includes("attempts")
          ? 400
          : 404;
      res.status(status).json({
        success: false,
        error: {
          code: "RESET_FAILED",
          message: msg,
        },
        timestamp: new Date().toISOString(),
      });
    }
  };

  registerManagedUser = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Administrator authentication required" },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      if (!["PLATFORM_ADMIN", "INSTITUTE_ADMIN"].includes(user.role)) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN_ACCESS",
            message:
              "Only Administrators are permitted to register Students, Faculty, or Consultant Agents.",
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const parsed = AdminCreateUserSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid registration details",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const created = await this.identityService.registerManagedUser(parsed.data);
      res.status(201).json({
        success: true,
        data: created,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Registration failed";
      const status = message.toLowerCase().includes("already exists") ? 409 : 400;
      res.status(status).json({
        success: false,
        error: { code: status === 409 ? "DUPLICATE_EMAIL" : "REGISTRATION_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  /**
   * GET /api/v1/identity/me
   * Fetches authenticated user's profile and track affiliations
   */
  getMe = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "User is not authenticated" },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const roleHint = user.role !== "ACADEMIC_REVIEWER" ? user.role : undefined;
      const currentUser = await this.identityService.getCurrentUser(user.id, user.email, roleHint);

      const response: ApiResponse<CurrentUserDto> = {
        success: true,
        data: currentUser,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: err.message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  /**
   * PATCH /api/v1/identity/me
   * Updates profile information (e.g. name, language)
   */
  updateMe = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "User is not authenticated" },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const parsed = UpdateProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid profile update parameters",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const updated = await this.identityService.updateProfile(user.id, parsed.data);

      const response: ApiResponse<CurrentUserDto> = {
        success: true,
        data: updated,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: err.message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  /**
   * GET /api/v1/identity/me/exam-access
   * Lists all active exam access entitlements for the student
   */
  getExamAccesses = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "User is not authenticated" },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const accesses = await this.identityService.getExamAccesses(user.id);

      const response: ApiResponse<ExamAccessDto[]> = {
        success: true,
        data: accesses,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message: err.message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  /**
   * POST /api/v1/identity/me/exam-access
   * Enrolls student into NEET-UG or IMAT track
   */
  selectExamTrack = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "User is not authenticated" },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const parsed = SelectExamTrackSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid exam track selection payload",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const access = await this.identityService.selectExamTrack(
        user.id,
        parsed.data,
        user.institutionId,
      );

      const response: ApiResponse<ExamAccessDto> = {
        success: true,
        data: access,
        timestamp: new Date().toISOString(),
      };
      res.status(201).json(response);
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: "EXAM_ACCESS_ERROR", message: err.message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  /**
   * PATCH /api/v1/identity/me/exam-access/:accessId
   * Switches exam version/year for an existing track access
   */
  switchExamYear = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "User is not authenticated" },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const { accessId } = req.params;
      const parsed = SwitchExamYearSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid switch exam year payload",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const updated = await this.identityService.switchExamYear(user.id, accessId, parsed.data);

      const response: ApiResponse<ExamAccessDto> = {
        success: true,
        data: updated,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: { code: "EXAM_ACCESS_ERROR", message: err.message },
        timestamp: new Date().toISOString(),
      });
    }
  };
}
