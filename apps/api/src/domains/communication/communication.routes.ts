import { Router } from "express";
import { CommunicationController } from "./communication.controller";
import { CommunicationService } from "./communication.service";
import { authenticate } from "../../middleware/authenticate";
import { requireRoles } from "../../middleware/require-permission";

export function createCommunicationRouter(service?: CommunicationService): Router {
  const router = Router();
  const controller = new CommunicationController(service);

  router.use(authenticate);

  router.get("/announcements", controller.listAnnouncements);
  router.post(
    "/announcements",
    requireRoles(["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.createAnnouncement,
  );
  router.delete(
    "/announcements/:id",
    requireRoles(["INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.deleteAnnouncement,
  );

  router.get("/community/posts", controller.listCommunityPosts);
  router.post("/community/posts", controller.createCommunityPost);
  router.post("/community/posts/:postId/replies", controller.addCommunityReply);
  router.patch(
    "/community/posts/:postId/status",
    requireRoles(["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.updateCommunityStatus,
  );
  router.delete("/community/posts/:postId", controller.deleteCommunityPost);
  router.delete("/community/posts/:postId/replies/:replyId", controller.deleteCommunityReply);
  router.delete("/community/posts/:postId/replies/:replyId", controller.deleteCommunityReply);

  router.get("/polls", controller.listPolls);
  router.post("/polls", requireRoles(["INSTITUTE_ADMIN", "PLATFORM_ADMIN"]), controller.createPoll);
  router.post("/polls/:pollId/vote", controller.votePoll);
  router.delete(
    "/polls/:pollId",
    requireRoles(["INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.deletePoll,
  );

  router.get("/polls", controller.listPolls);
  router.post("/polls", requireRoles(["INSTITUTE_ADMIN", "PLATFORM_ADMIN"]), controller.createPoll);
  router.post("/polls/:pollId/vote", controller.votePoll);
  router.delete(
    "/polls/:pollId",
    requireRoles(["INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.deletePoll,
  );

  router.get("/calendar", controller.listCalendarEvents);
  router.post(
    "/calendar",
    requireRoles(["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.createCalendarEvent,
  );
  router.delete(
    "/calendar/:id",
    requireRoles(["INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.deleteCalendarEvent,
  );

  return router;
}
