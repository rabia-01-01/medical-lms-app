import { Request, Response } from "express";
import {
  ApiResponse,
  CreateResourceSchema,
  ExamTrackCodeEnum,
  PublishResourceSchema,
  ResourceMetadataDto,
  ResourceTypeEnum,
} from "@MedPrep/api-contracts";
import {
  ResourceForbiddenError,
  ResourceNotFoundError,
  ResourcesService,
} from "./resources.service";

export class ResourcesController {
  constructor(private readonly service: ResourcesService = new ResourcesService()) {}

  listResources = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "User authentication required." },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const trackParsed = req.query.examTrack
        ? ExamTrackCodeEnum.safeParse(String(req.query.examTrack))
        : null;
      const typeParsed = req.query.resourceType
        ? ResourceTypeEnum.safeParse(String(req.query.resourceType))
        : null;

      const items = await this.service.listResources(user, {
        examTrack: trackParsed?.success ? trackParsed.data : undefined,
        resourceType: typeParsed?.success ? typeParsed.data : undefined,
        syllabusNodeId:
          typeof req.query.syllabusNodeId === "string" ? req.query.syllabusNodeId : undefined,
      });

      const response: ApiResponse<ResourceMetadataDto[]> = {
        success: true,
        data: items,
        timestamp: new Date().toISOString(),
      };
      res.status(200).json(response);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to list resources";
      const isConfigErr = /Supabase configuration error|Invalid API key/i.test(message);
      res.status(isConfigErr ? 503 : 500).json({
        success: false,
        error: { code: isConfigErr ? "SUPABASE_CONFIG_ERROR" : "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  getResource = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "User authentication required." },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await this.service.getResourceWithSignedAccess(user, req.params.resourceId);
      res.status(200).json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      if (err instanceof ResourceForbiddenError) {
        res.status(403).json({
          success: false,
          error: { code: "FORBIDDEN_ACCESS", message: err.message },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      if (err instanceof ResourceNotFoundError) {
        res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: err.message },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const message = err instanceof Error ? err.message : "Failed to load resource";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  createResource = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "User authentication required." },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const parsed = CreateResourceSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid resource creation payload",
            details: parsed.error.format(),
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const created = await this.service.createResource(user, parsed.data);
      res.status(201).json({
        success: true,
        data: created,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      if (err instanceof ResourceForbiddenError) {
        res.status(403).json({
          success: false,
          error: { code: "FORBIDDEN_ACCESS", message: err.message },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const message = err instanceof Error ? err.message : "Failed to create resource";
      res.status(400).json({
        success: false,
        error: { code: "BAD_REQUEST", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  publishResource = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "User authentication required." },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const parsed = PublishResourceSchema.safeParse(req.body || {});
      const updated = await this.service.publishResource(
        user,
        req.params.resourceId,
        parsed.success ? parsed.data : undefined,
      );

      res.status(200).json({
        success: true,
        data: updated,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      if (err instanceof ResourceForbiddenError) {
        res.status(403).json({
          success: false,
          error: { code: "FORBIDDEN_ACCESS", message: err.message },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      if (err instanceof ResourceNotFoundError) {
        res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: err.message },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const message = err instanceof Error ? err.message : "Failed to publish resource";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  deleteResource = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res.status(401).json({
          success: false,
          error: { code: "UNAUTHORIZED", message: "User authentication required." },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await this.service.deleteResource(user, req.params.resourceId);
      res.status(200).json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      if (err instanceof ResourceForbiddenError) {
        res.status(403).json({
          success: false,
          error: { code: "FORBIDDEN_ACCESS", message: err.message },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      if (err instanceof ResourceNotFoundError) {
        res.status(404).json({
          success: false,
          error: { code: "NOT_FOUND", message: err.message },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const message = err instanceof Error ? err.message : "Failed to delete resource";
      res.status(500).json({
        success: false,
        error: { code: "INTERNAL_ERROR", message },
        timestamp: new Date().toISOString(),
      });
    }
  };

  verifySignedDownload = async (req: Request, res: Response): Promise<void> => {
    try {
      const storagePath = String(req.query.path || "");
      const expiresEpoch = Number(req.query.expires || 0);
      const signature = String(req.query.sig || "");
      const bucketId = String(req.query.bucket || "resources");

      if (!storagePath || !expiresEpoch || !signature) {
        res.status(403).json({
          success: false,
          error: { code: "FORBIDDEN_ACCESS", message: "Missing signed URL parameters." },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      this.service.verifySignedUrlAccess(storagePath, expiresEpoch, signature, Date.now(), bucketId);

      res.status(200).json({
        success: true,
        data: {
          path: storagePath,
          authorized: true,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err: unknown) {
      res.status(403).json({
        success: false,
        error: {
          code: "SIGNED_URL_EXPIRED_OR_INVALID",
          message: err instanceof Error ? err.message : "Access forbidden.",
        },
        timestamp: new Date().toISOString(),
      });
    }
  };
}
