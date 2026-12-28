import { Request, Response } from "express";
import { CreateBatchSchema, ExamTrackCodeEnum } from "@MedPrep/api-contracts";
import { BatchForbiddenError, BatchNotFoundError, BatchesService } from "./batches.service";

export class BatchesController {
  constructor(private readonly service: BatchesService = new BatchesService()) {}

  listBatches = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required." },
        });
        return;
      }
      const trackParsed = req.query.examTrack
        ? ExamTrackCodeEnum.safeParse(String(req.query.examTrack))
        : null;
      const items = await this.service.listBatches(
        user,
        trackParsed?.success ? trackParsed.data : undefined,
      );
      res.status(200).json({ success: true, data: items, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  createBatch = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required." },
        });
        return;
      }
      const parsed = CreateBatchSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid batch payload",
            details: parsed.error.format(),
          },
        });
        return;
      }
      const created = await this.service.createBatch(user, parsed.data);
      res.status(201).json({ success: true, data: created, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  deleteBatch = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required." },
        });
        return;
      }
      const result = await this.service.deleteBatch(user, req.params.batchId);
      res.status(200).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  enrollBatch = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required." },
        });
        return;
      }
      const enrollment = await this.service.enrollInBatch(user, req.params.batchId);
      res
        .status(201)
        .json({ success: true, data: enrollment, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  private handleError(res: Response, err: unknown): void {
    if (err instanceof BatchForbiddenError) {
      res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN_ACCESS", message: err.message },
      });
      return;
    }
    if (err instanceof BatchNotFoundError) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: err.message },
      });
      return;
    }
    const message = err instanceof Error ? err.message : "Batch error";
    res.status(400).json({
      success: false,
      error: { code: "BAD_REQUEST", message },
    });
  }
}
