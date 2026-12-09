import { Request, Response } from "express";
import { ApiResponse, TopicProgressDto, UpdateTopicProgressSchema } from "@MedPrep/api-contracts";
import { StudentProgressService } from "./student-progress.service";

export class StudentProgressController {
  constructor(private readonly service: StudentProgressService = new StudentProgressService()) {}

  getProgress = async (req: Request, res: Response): Promise<void> => {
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

      const prefix = typeof req.query.prefix === "string" ? req.query.prefix : undefined;
      const items = await this.service.getStudentProgress(user.id, prefix);

      const response: ApiResponse<TopicProgressDto[]> = {
        success: true,
        data: items,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load learning progress";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  updateTopicProgress = async (req: Request, res: Response): Promise<void> => {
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

      const parsed = UpdateTopicProgressSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid topic progress payload",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const updated = await this.service.updateTopicProgress(
        user.id,
        req.params.syllabusNodeId,
        parsed.data,
      );

      const response: ApiResponse<TopicProgressDto> = {
        success: true,
        data: updated,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to update topic progress";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };
}
