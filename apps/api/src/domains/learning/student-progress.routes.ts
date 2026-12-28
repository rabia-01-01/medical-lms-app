import { Router } from "express";
import { StudentProgressController } from "./student-progress.controller";
import { StudentProgressService } from "./student-progress.service";
import { authenticate } from "../../middleware/authenticate";
import { requireRoles } from "../../middleware/require-permission";

export function createLearningRouter(service?: StudentProgressService): Router {
  const router = Router();
  const controller = new StudentProgressController(service);

  router.use(authenticate);

  router.get("/progress", controller.getProgress);
  router.get(
    "/progress/students",
    requireRoles(["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.getStudentSummaries,
  );
  router.put("/progress/:syllabusNodeId", controller.updateTopicProgress);
  router.post("/assistant/ask", controller.askStudyAssistant);
  router.get("/assistant/history", controller.getStudyAssistantHistory);

  return router;
}
