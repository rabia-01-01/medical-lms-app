import { Request, Response } from "express";
import {
  ApiResponse,
  BulkQuestionAuthoringResultDto,
  BulkQuestionAuthoringSchema,
  BulkQuestionVersionReviewSchema,
  CreateQuestionVersionSchema,
  ExamTrackCodeEnum,
  QuestionAuthoringInputSchema,
  QuestionContainerDto,
  QuestionReviewStatusEnum,
  QuestionVersionDto,
  QuestionVersionReviewSchema,
} from "@MedPrep/api-contracts";
import {
  QuestionAuthoringService,
  QuestionBankForbiddenError,
  QuestionBankNotFoundError,
  QuestionBankValidationError,
} from "./question-authoring.service";

export class QuestionAuthoringController {
  constructor(
    private readonly service: QuestionAuthoringService = new QuestionAuthoringService(),
  ) {}

  listQuestions = async (req: Request, res: Response): Promise<void> => {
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

      const trackParsed = req.query.examTrack
        ? ExamTrackCodeEnum.safeParse(String(req.query.examTrack))
        : null;
      const statusParsed = req.query.status
        ? QuestionReviewStatusEnum.safeParse(String(req.query.status))
        : null;

      const items = await this.service.listQuestions(user, {
        examTrack: trackParsed?.success ? trackParsed.data : undefined,
        status: statusParsed?.success ? statusParsed.data : undefined,
      });

      const response: ApiResponse<QuestionContainerDto[]> = {
        success: true,
        data: items,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err) {
      this.handleError(res, err);
    }
  };

  getQuestionVersions = async (req: Request, res: Response): Promise<void> => {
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

      const versions = await this.service.getQuestionVersions(user, req.params.questionId);
      const response: ApiResponse<QuestionVersionDto[]> = {
        success: true,
        data: versions,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err) {
      this.handleError(res, err);
    }
  };

  createQuestion = async (req: Request, res: Response): Promise<void> => {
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

      const parsed = QuestionAuthoringInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid question payload",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const created = await this.service.createQuestion(user, parsed.data);
      const response: ApiResponse<QuestionContainerDto> = {
        success: true,
        data: created,
        timestamp: new Date().toISOString(),
      };
      res.status(201).json(response);
    } catch (err) {
      this.handleError(res, err);
    }
  };

  createQuestionVersion = async (req: Request, res: Response): Promise<void> => {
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

      const parsed = CreateQuestionVersionSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid question version payload",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const version = await this.service.createNewVersion(user, req.params.questionId, parsed.data);
      const response: ApiResponse<QuestionVersionDto> = {
        success: true,
        data: version,
        timestamp: new Date().toISOString(),
      };
      res.status(201).json(response);
    } catch (err) {
      this.handleError(res, err);
    }
  };

  reviewQuestionVersion = async (req: Request, res: Response): Promise<void> => {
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

      const parsed = QuestionVersionReviewSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid review decision payload",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const updated = await this.service.reviewQuestionVersion(
        user,
        req.params.versionId,
        parsed.data,
      );
      const response: ApiResponse<QuestionVersionDto> = {
        success: true,
        data: updated,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err) {
      this.handleError(res, err);
    }
  };

  createQuestionsBulk = async (req: Request, res: Response): Promise<void> => {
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

      const parsed = BulkQuestionAuthoringSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid bulk question payload",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await this.service.createQuestionsBulk(user, parsed.data);
      const response: ApiResponse<BulkQuestionAuthoringResultDto> = {
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      };
      res.status(201).json(response);
    } catch (err) {
      this.handleError(res, err);
    }
  };

  bulkReviewQuestionVersions = async (req: Request, res: Response): Promise<void> => {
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

      const parsed = BulkQuestionVersionReviewSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid bulk review payload",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const updated = await this.service.bulkReviewQuestionVersions(user, parsed.data);
      const response: ApiResponse<QuestionVersionDto[]> = {
        success: true,
        data: updated,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err) {
      this.handleError(res, err);
    }
  };

  private handleError(res: Response, err: unknown): void {
    if (err instanceof QuestionBankForbiddenError) {
      res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN_ACCESS", message: err.message },
        timestamp: new Date().toISOString(),
      });
      return;
    }
    if (err instanceof QuestionBankNotFoundError) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: err.message },
        timestamp: new Date().toISOString(),
      });
      return;
    }
    if (err instanceof QuestionBankValidationError) {
      res.status(400).json({
        success: false,
        error: { code: "VALIDATION_FAILED", message: err.message },
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const message = err instanceof Error ? err.message : "Question bank operation failed";
    res.status(500).json({
      success: false,
      error: { code: "INTERNAL_ERROR", message },
      timestamp: new Date().toISOString(),
    });
  }
}
