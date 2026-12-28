import express, { Express, Request, Response, NextFunction } from "express";
import cors from "cors";
import helmet from "helmet";
import { env } from "./config/env";
import { createAIDraftsRouter, createQuestionBankRouter } from "./domains/content-bank";
import { createIdentityRouter } from "./domains/identity";
import { createAcademicsRouter } from "./domains/academics";
import { createAssessmentsRouter } from "./domains/assessments";
import { createLearningRouter } from "./domains/learning";
import { createResourcesRouter } from "./domains/resources";
import { createAnalyticsRouter } from "./domains/analytics";
import { createBatchesRouter } from "./domains/tenancy";
import { createCommunicationRouter } from "./domains/communication";
import { createGrowthRouter } from "./domains/platform";

export function createApp(): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
  app.use(express.json({ limit: "20mb" }));

  // System Health & Readiness
  app.get("/health", (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      service: "MedPrep-api",
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/ready", (_req: Request, res: Response) => {
    const memory = process.memoryUsage();
    res.status(200).json({
      status: "ready",
      service: "MedPrep-api",
      environment: env.NODE_ENV,
      uptimeSeconds: Math.round(process.uptime()),
      memoryMb: {
        rss: Math.round(memory.rss / (1024 * 1024)),
        heapUsed: Math.round(memory.heapUsed / (1024 * 1024)),
      },
      checks: {
        process: "ok",
        apiRouter: "ok",
      },
      timestamp: new Date().toISOString(),
    });
  });

  // Identity & Dual-Track Routes
  app.use("/api/v1/identity", createIdentityRouter());

  // Phase 2: Academics, Assessments, Learning Progress & Protected Resources
  app.use("/api/v1", createAcademicsRouter());
  app.use("/api/v1", createAssessmentsRouter());
  app.use("/api/v1/learning", createLearningRouter());
  app.use("/api/v1/resources", createResourcesRouter());
  app.use("/api/v1/analytics", createAnalyticsRouter());
  app.use("/api/v1/batches", createBatchesRouter());
  app.use("/api/v1/communication", createCommunicationRouter());
  app.use("/api/v1/growth", createGrowthRouter());

  // Phase 3: Question Bank Governance & AI Content Bank Routes
  app.use("/api/v1", createQuestionBankRouter());
  app.use("/api/v1/content-bank/ai-drafts", createAIDraftsRouter());

  // Centralized Error Handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error("Unhandled API Error:", err);
    res.status(500).json({
      success: false,
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: env.NODE_ENV === "production" ? "An unexpected error occurred." : err.message,
      },
      timestamp: new Date().toISOString(),
    });
  });

  return app;
}
