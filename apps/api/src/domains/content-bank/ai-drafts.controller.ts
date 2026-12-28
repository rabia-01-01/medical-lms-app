import { Request, Response, NextFunction } from "express";
import { AIDraftsService, AuthContext } from "./ai-drafts.service";

export class AIDraftsController {
  constructor(private readonly draftsService: AIDraftsService) {}

  generate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = this.extractAuth(req);
      const result = await this.draftsService.generateQuestions(req.body, auth);
      res.status(202).json({
        success: true,
        data: result,
      });
    } catch (err) {
      this.handleError(res, err, next);
    }
  };

  getJobStatus = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = this.extractAuth(req);
      const { jobId } = req.params;
      const job = await this.draftsService.getJobStatus(jobId, auth);
      res.json({
        success: true,
        data: job,
      });
    } catch (err) {
      this.handleError(res, err, next);
    }
  };

  getPendingReviews = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = this.extractAuth(req);
      const reviews = await this.draftsService.getPendingReviews(auth);
      res.json({
        success: true,
        data: reviews,
      });
    } catch (err) {
      this.handleError(res, err, next);
    }
  };

  decideReview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = this.extractAuth(req);
      const { reviewId } = req.params;
      const result = await this.draftsService.reviewDraft(
        {
          reviewId,
          decision: req.body.decision,
          comments: req.body.comments,
          edits: req.body.edits,
        },
        auth,
      );
      res.json({
        success: true,
        data: result,
      });
    } catch (err) {
      this.handleError(res, err, next);
    }
  };

  bulkDecideReviews = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const auth = this.extractAuth(req);
      const result = await this.draftsService.bulkReviewDrafts(req.body, auth);
      res.json({
        success: true,
        data: result,
      });
    } catch (err) {
      this.handleError(res, err, next);
    }
  };

  private handleError(res: Response, err: unknown, next: NextFunction): void {
    if (err instanceof Error) {
      if (err.message.startsWith("Access Denied") || err.message.startsWith("Access denied")) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN_ACCESS",
            message: err.message,
          },
        });
        return;
      }
      if (err.message.includes("not found")) {
        res.status(404).json({
          success: false,
          error: {
            code: "NOT_FOUND",
            message: err.message,
          },
        });
        return;
      }
    }
    next(err);
  }

  /**
   * Helper extracting auth identity and role from headers/request context
   */
  private extractAuth(req: Request): AuthContext {
    // In production, populated by Supabase JWT auth middleware
    // We provide a fallback for testing or read from headers
    const userId =
      (req.headers["x-user-id"] as string) || (req as any).user?.id || "demo-faculty-id";
    const role = (req.headers["x-user-role"] as any) || (req as any).user?.role || "FACULTY";
    const institutionId =
      (req.headers["x-institution-id"] as string) || (req as any).user?.institutionId || null;

    return {
      userId,
      role,
      institutionId,
    };
  }
}
