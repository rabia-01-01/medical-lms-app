import { Router } from "express";
import { StudentProgressController } from "./student-progress.controller";
import { StudentProgressService } from "./student-progress.service";
import { authenticate } from "../../middleware/authenticate";

export function createLearningRouter(service?: StudentProgressService): Router {
  const router = Router();
  const controller = new StudentProgressController(service);

  router.use(authenticate);

  router.get("/progress", controller.getProgress);
  router.put("/progress/:syllabusNodeId", controller.updateTopicProgress);

  return router;
}
