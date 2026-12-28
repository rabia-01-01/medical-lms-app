import { Router } from "express";
import { AssessmentsController } from "./assessments.controller";
import { AssessmentsService } from "./assessments.service";
import { authenticate } from "../../middleware/authenticate";
import { requireRoles } from "../../middleware/require-permission";

export function createAssessmentsRouter(service?: AssessmentsService): Router {
  const router = Router();
  const controller = new AssessmentsController(service);

  router.use(authenticate);

  router.get("/assessments", controller.listAssessments);
  router.post(
    "/assessments",
    requireRoles(["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.createAssessment,
  );
  router.delete(
    "/assessments/:id",
    requireRoles(["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.deleteAssessment,
  );
  router.post("/attempts", controller.startAttempt);
  router.get("/attempts/:id", controller.getAttempt);
  router.put("/attempts/:id/answers", controller.autosaveAnswer);
  router.post("/attempts/:id/submit", controller.submitAttempt);
  router.get("/attempts/:id/result", controller.getAttemptResult);

  return router;
}
