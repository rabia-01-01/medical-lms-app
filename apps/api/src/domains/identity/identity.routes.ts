import { Router } from "express";
import { IdentityController } from "./identity.controller";
import { IdentityService } from "./identity.service";
import { authenticate } from "../../middleware/authenticate";

export function createIdentityRouter(service?: IdentityService): Router {
  const router = Router();
  const controller = new IdentityController(service);

  // All identity routes require valid authentication
  router.use(authenticate);

  router.get("/me", controller.getMe);
  router.patch("/me", controller.updateMe);
  router.get("/me/exam-access", controller.getExamAccesses);
  router.post("/me/exam-access", controller.selectExamTrack);
  router.patch("/me/exam-access/:accessId", controller.switchExamYear);

  return router;
}
