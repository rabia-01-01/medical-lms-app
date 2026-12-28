import { Request, Response } from "express";
import {
  ApiResponse,
  CohortAnalyticsSummaryDto,
  ExamTrackCodeEnum,
  StudentAnalyticsReportDto,
} from "@MedPrep/api-contracts";
import { AnalyticsService } from "./analytics.service";

export class AnalyticsController {
  constructor(private readonly service: AnalyticsService = new AnalyticsService()) {}

  private parseTrack(req: Request) {
    const raw = req.query.examTrack ? String(req.query.examTrack) : "NEET_UG";
    return ExamTrackCodeEnum.safeParse(raw);
  }

  getOverview = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required." },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const trackParsed = this.parseTrack(req);
      if (!trackParsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "examTrack query parameter must be NEET_UG or IMAT.",
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const report = await this.service.getOverview(user.id, trackParsed.data);
      const response: ApiResponse<StudentAnalyticsReportDto> = {
        success: true,
        data: report,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to compute analytics overview";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  getRadar = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required." },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const trackParsed = this.parseTrack(req);
      if (!trackParsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "examTrack query parameter must be NEET_UG or IMAT.",
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const report = await this.service.getOverview(user.id, trackParsed.data);
      res.status(200).json({
        success: true,
        data: {
          examTrack: report.examTrack,
          overallAccuracyPercentage: report.overallAccuracyPercentage,
          sectionBreakdown: report.sectionBreakdown,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load performance radar";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  getRevisions = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required." },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const trackParsed = this.parseTrack(req);
      if (!trackParsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "examTrack query parameter must be NEET_UG or IMAT.",
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const report = await this.service.getOverview(user.id, trackParsed.data);
      res.status(200).json({
        success: true,
        data: {
          examTrack: report.examTrack,
          revisionIntelligence: report.revisionIntelligence,
          strengths: report.strengths,
          focusAreas: report.focusAreas,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load revision intelligence";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  getCohortSummary = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required." },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const trackParsed = this.parseTrack(req);
      if (!trackParsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "examTrack query parameter must be NEET_UG or IMAT.",
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const summary = await this.service.getCohortSummary(trackParsed.data);
      const response: ApiResponse<CohortAnalyticsSummaryDto> = {
        success: true,
        data: summary,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to load cohort analytics";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };
}
