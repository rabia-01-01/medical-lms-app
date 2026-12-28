import { Request, Response } from "express";
import {
  ApiResponse,
  AssessmentAttemptDto,
  AssessmentResultDto,
  AssessmentSummaryDto,
  AutosaveAnswerBodySchema,
  CreateAssessmentSchema,
  CreateAttemptSchema,
  ExamTrackCodeEnum,
} from "@MedPrep/api-contracts";
import {
  AssessmentDeadlineError,
  AssessmentForbiddenError,
  AssessmentNotFoundError,
  AssessmentStateError,
  AssessmentsService,
} from "./assessments.service";

export class AssessmentsController {
  constructor(private readonly service: AssessmentsService = new AssessmentsService()) {}

  listAssessments = async (req: Request, res: Response): Promise<void> => {
    try {
      const trackParsed = req.query.examTrack
        ? ExamTrackCodeEnum.safeParse(String(req.query.examTrack))
        : null;

      const items = await this.service.listAssessments(
        trackParsed?.success ? trackParsed.data : undefined,
      );

      const response: ApiResponse<AssessmentSummaryDto[]> = {
        success: true,
        data: items,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load assessments";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  createAssessment = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required" },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const parsed = CreateAssessmentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid assessment creation payload",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const created = await this.service.createAssessmentFromQuestionBank(user, parsed.data);
      const response: ApiResponse<AssessmentSummaryDto> = {
        success: true,
        data: created,
        timestamp: new Date().toISOString(),
      };
      res.status(201).json(response);
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  deleteAssessment = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required" },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await this.service.deleteAssessment(user, req.params.id);
      res.status(200).json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  startAttempt = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required" },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const parsed = CreateAttemptSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid attempt creation payload",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const attempt = await this.service.startAttempt(user.id, parsed.data.assessmentId);
      const response: ApiResponse<AssessmentAttemptDto> = {
        success: true,
        data: attempt,
        timestamp: new Date().toISOString(),
      };
      res.status(201).json(response);
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  getAttempt = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required" },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const attempt = await this.service.getAttempt(user.id, req.params.id);
      const response: ApiResponse<AssessmentAttemptDto> = {
        success: true,
        data: attempt,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  autosaveAnswer = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required" },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const parsed = AutosaveAnswerBodySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid answer payload",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const saved = await this.service.autosaveAnswer(user.id, req.params.id, parsed.data);
      res.status(200).json({
        success: true,
        data: saved,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  submitAttempt = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required" },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await this.service.submitAttempt(user.id, req.params.id);
      const response: ApiResponse<AssessmentResultDto> = {
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  getAttemptResult = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required" },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await this.service.getAttemptResult(user.id, req.params.id);
      const response: ApiResponse<AssessmentResultDto> = {
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  private handleError(res: Response, err: unknown): void {
    if (err instanceof AssessmentForbiddenError) {
      res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN_ACCESS", message: err.message },
        timestamp: new Date().toISOString(),
      });
      return;
    }
    if (err instanceof AssessmentNotFoundError) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: err.message },
        timestamp: new Date().toISOString(),
      });
      return;
    }
    if (err instanceof AssessmentDeadlineError) {
      res.status(403).json({
        success: false,
        error: { code: "DEADLINE_EXCEEDED", message: err.message },
        timestamp: new Date().toISOString(),
      });
      return;
    }
    if (err instanceof AssessmentStateError) {
      res.status(409).json({
        success: false,
        error: { code: "INVALID_ATTEMPT_STATE", message: err.message },
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const message = err instanceof Error ? err.message : "Assessment engine error";
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message },
      timestamp: new Date().toISOString(),
    });
  }
}
