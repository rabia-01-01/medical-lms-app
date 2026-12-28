import { Request, Response } from "express";
import {
  ApiResponse,
  ExamTrackCodeEnum,
  StudentLearningSummaryDto,
  StudyAssistantAskSchema,
  StudyAssistantResponseDto,
  TopicProgressDto,
  UpdateTopicProgressSchema,
} from "@MedPrep/api-contracts";
import { StudentProgressService } from "./student-progress.service";
import { StudyAssistantService } from "./study-assistant.service";

export class StudentProgressController {
  constructor(
    private readonly service: StudentProgressService = new StudentProgressService(),
    private readonly assistantService: StudyAssistantService = new StudyAssistantService(),
  ) {}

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
        { email: user.email },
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

  getStudentSummaries = async (req: Request, res: Response): Promise<void> => {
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
      if (!["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"].includes(user.role)) {
        res.status(403).json({
          success: false,
          error: {
            code: "FORBIDDEN_ACCESS",
            message: "Only faculty and administrators can inspect student learning progress.",
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const parsedTrack = req.query.examTrack
        ? ExamTrackCodeEnum.safeParse(String(req.query.examTrack))
        : null;
      const summaries = await this.service.getAllStudentSummaries(
        parsedTrack?.success ? parsedTrack.data : undefined,
      );

      const response: ApiResponse<StudentLearningSummaryDto[]> = {
        success: true,
        data: summaries,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to fetch student summaries";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  askStudyAssistant = async (req: Request, res: Response): Promise<void> => {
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

      const parsed = StudyAssistantAskSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid study assistant query",
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const reply = await this.assistantService.askQuestion(user.id, parsed.data);
      const response: ApiResponse<StudyAssistantResponseDto> = {
        success: true,
        data: reply,
        timestamp: new Date().toISOString(),
      };
      res.status(201).json(response);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to generate tutor response";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  getStudyAssistantHistory = async (req: Request, res: Response): Promise<void> => {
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
      const parsedTrack = req.query.examTrack
        ? ExamTrackCodeEnum.safeParse(String(req.query.examTrack))
        : null;
      const items = await this.assistantService.getHistory(
        user.id,
        parsedTrack?.success ? parsedTrack.data : undefined,
      );
      res.status(200).json({
        success: true,
        data: items,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load tutor history";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };
}
