import { Request, Response } from "express";
import { IdentityService } from "./identity.service";
import {
  SelectExamTrackSchema,
  SwitchExamYearSchema,
  UpdateProfileSchema,
  ApiResponse,
  CurrentUserDto,
  ExamAccessDto,
} from "@MedPrep/api-contracts";

export class IdentityController {
  constructor(private readonly identityService: IdentityService = new IdentityService()) {}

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

      const currentUser = await this.identityService.getCurrentUser(user.id, user.email);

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
