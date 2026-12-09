import { Request, Response } from "express";
import {
  ExamTrackCodeEnum,
  ApiResponse,
  ExamTrackDto,
  ExamVersionDto,
  SyllabusTreeDto,
} from "@MedPrep/api-contracts";
import { AcademicsService } from "./academics.service";

export class AcademicsController {
  constructor(private readonly service: AcademicsService = new AcademicsService()) {}

  getExamTracks = async (_req: Request, res: Response): Promise<void> => {
    try {
      const tracks = await this.service.getExamTracks();
      const response: ApiResponse<ExamTrackDto[]> = {
        success: true,
        data: tracks,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load exam tracks";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  getExamVersions = async (req: Request, res: Response): Promise<void> => {
    try {
      const examCodeRaw = (req.params.examCode || "").toUpperCase();
      const parsed = ExamTrackCodeEnum.safeParse(examCodeRaw);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "INVALID_EXAM_TRACK",
            message: `Unsupported exam track '${req.params.examCode}'. Supported tracks: NEET_UG, IMAT.`,
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const versions = await this.service.getExamVersions(parsed.data);
      const response: ApiResponse<ExamVersionDto[]> = {
        success: true,
        data: versions,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load exam versions";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  getCurriculumTree = async (req: Request, res: Response): Promise<void> => {
    try {
      const tree = await this.service.getCurriculumTree(req.params.versionId);
      const response: ApiResponse<SyllabusTreeDto> = {
        success: true,
        data: tree,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load curriculum";
      const status = message.includes("not found") || message.includes("No published") ? 404 : 500;
      res.status(status).json({
        success: false,
        error: { code: status === 404 ? "NOT_FOUND" : "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  getSyllabusNode = async (req: Request, res: Response): Promise<void> => {
    try {
      const detail = await this.service.getSyllabusNodeDetail(req.params.nodeId);
      res.status(200).json({
        success: true,
        data: detail,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load syllabus node";
      const status = message.includes("not found") ? 404 : 500;
      res.status(status).json({
        success: false,
        error: { code: status === 404 ? "NOT_FOUND" : "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };
}
