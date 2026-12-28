import { Request, Response } from "express";
import {
  CommunicationTrackScopeEnum,
  CreateAnnouncementSchema,
  CreateCalendarEventSchema,
  CreateCommunityPostSchema,
  CreateCommunityReplySchema,
  CreatePollSchema,
  UpdateCommunityStatusSchema,
  VotePollSchema,
} from "@MedPrep/api-contracts";
import {
  CommunicationForbiddenError,
  CommunicationNotFoundError,
  CommunicationService,
} from "./communication.service";

export class CommunicationController {
  constructor(private readonly service: CommunicationService = new CommunicationService()) {}

  private parseTrack(req: Request) {
    const raw = req.query.examTrack ? String(req.query.examTrack) : "ALL";
    const parsed = CommunicationTrackScopeEnum.safeParse(raw);
    return parsed.success ? parsed.data : "ALL";
  }

  listAnnouncements = async (req: Request, res: Response): Promise<void> => {
    try {
      const items = await this.service.listAnnouncements(this.parseTrack(req));
      res.status(200).json({ success: true, data: items, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  createAnnouncement = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = CreateAnnouncementSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid announcement payload",
            details: parsed.error.format(),
          },
        });
        return;
      }
      const created = await this.service.createAnnouncement(user, parsed.data);
      res.status(201).json({ success: true, data: created, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  deleteAnnouncement = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const result = await this.service.deleteAnnouncement(user, req.params.id);
      res.status(200).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  listCommunityPosts = async (req: Request, res: Response): Promise<void> => {
    try {
      const items = await this.service.listCommunityPosts(this.parseTrack(req));
      res.status(200).json({ success: true, data: items, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  createCommunityPost = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = CreateCommunityPostSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid community post payload",
            details: parsed.error.format(),
          },
        });
        return;
      }
      const created = await this.service.createCommunityPost(user, parsed.data);
      res.status(201).json({ success: true, data: created, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  addCommunityReply = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = CreateCommunityReplySchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid reply payload",
            details: parsed.error.format(),
          },
        });
        return;
      }
      const reply = await this.service.addCommunityReply(user, req.params.postId, parsed.data);
      res.status(201).json({ success: true, data: reply, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  updateCommunityStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = UpdateCommunityStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid status payload",
            details: parsed.error.format(),
          },
        });
        return;
      }
      const updated = await this.service.updateCommunityPostStatus(
        user,
        req.params.postId,
        parsed.data.status,
      );
      res.status(200).json({ success: true, data: updated, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  deleteCommunityPost = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const result = await this.service.deleteCommunityPost(user, req.params.postId);
      res.status(200).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  listCalendarEvents = async (req: Request, res: Response): Promise<void> => {
    try {
      const items = await this.service.listCalendarEvents(this.parseTrack(req));
      res.status(200).json({ success: true, data: items, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  createCalendarEvent = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = CreateCalendarEventSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid calendar event payload",
            details: parsed.error.format(),
          },
        });
        return;
      }
      const created = await this.service.createCalendarEvent(user, parsed.data);
      res.status(201).json({ success: true, data: created, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  deleteCalendarEvent = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const result = await this.service.deleteCalendarEvent(user, req.params.id);
      res.status(200).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  deleteCommunityReply = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const result = await this.service.deleteCommunityReply(
        user,
        req.params.postId,
        req.params.replyId,
      );
      res.status(200).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  listPolls = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const items = await this.service.listPolls(user, this.parseTrack(req));
      res.status(200).json({ success: true, data: items, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  createPoll = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = CreatePollSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid poll payload",
            details: parsed.error.format(),
          },
        });
        return;
      }
      const created = await this.service.createPoll(user, parsed.data);
      res.status(201).json({ success: true, data: created, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  votePoll = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = VotePollSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "Invalid vote payload",
            details: parsed.error.format(),
          },
        });
        return;
      }
      const updated = await this.service.votePoll(user, req.params.pollId, parsed.data.optionId);
      res.status(200).json({ success: true, data: updated, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  deletePoll = async (req: Request, res: Response): Promise<void> => {
    try {
      const user = req.user;
      if (!user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const result = await this.service.deletePoll(user, req.params.pollId);
      res.status(200).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  private handleError(res: Response, err: unknown): void {
    if (err instanceof CommunicationForbiddenError) {
      res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN_ACCESS", message: err.message },
      });
      return;
    }
    if (err instanceof CommunicationNotFoundError) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: err.message },
      });
      return;
    }
    const message = err instanceof Error ? err.message : "Communication service error";
    res.status(400).json({
      success: false,
      error: { code: "BAD_REQUEST", message },
    });
  }
}
