import { Router } from "express";
import { AcademicsController } from "./academics.controller";
import { AcademicsService } from "./academics.service";
import { authenticate } from "../../middleware/authenticate";

export function createAcademicsRouter(service?: AcademicsService): Router {
  const router = Router();
  const controller = new AcademicsController(service);

  router.use(authenticate);

  router.get("/exam-tracks", controller.getExamTracks);
  router.get("/exam-tracks/:examCode/versions", controller.getExamVersions);
  router.get("/exam-versions/:versionId/curriculum", controller.getCurriculumTree);
  router.get("/syllabus-nodes/:nodeId", controller.getSyllabusNode);

  return router;
}
