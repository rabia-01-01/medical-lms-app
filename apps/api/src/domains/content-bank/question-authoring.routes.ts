import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { requireRoles } from "../../middleware/require-permission";
import { QuestionAuthoringController } from "./question-authoring.controller";
import { QuestionAuthoringService } from "./question-authoring.service";

const FACULTY_ADMIN_ROLES = [
  "FACULTY",
  "ACADEMIC_REVIEWER",
  "INSTITUTE_ADMIN",
  "PLATFORM_ADMIN",
] as const;

export function createQuestionBankRouter(service?: QuestionAuthoringService): Router {
  const router = Router();
  const controller = new QuestionAuthoringController(service);

  router.use(authenticate);
  router.use(requireRoles([...FACULTY_ADMIN_ROLES]));

  router.get("/questions", controller.listQuestions);
  router.get("/questions/:questionId/versions", controller.getQuestionVersions);
  router.post("/questions", controller.createQuestion);
  router.post("/questions/bulk", controller.createQuestionsBulk);
  router.post("/questions/:questionId/versions", controller.createQuestionVersion);
  router.post("/question-versions/bulk-review", controller.bulkReviewQuestionVersions);
  router.post("/question-versions/:versionId/review", controller.reviewQuestionVersion);

  return router;
}
