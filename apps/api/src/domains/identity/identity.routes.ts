import { Router } from "express";
import { IdentityController } from "./identity.controller";
import { IdentityService } from "./identity.service";
import { authenticate } from "../../middleware/authenticate";
import { requireRoles } from "../../middleware/require-permission";

export function createIdentityRouter(service?: IdentityService): Router {
  const router = Router();
  const controller = new IdentityController(service);

  // Public credential login & portal self-service endpoints
  router.post("/auth/login", controller.login);
  router.get("/auth/setup-status", controller.setupStatus);
  router.post("/auth/signup", controller.portalSignup);
  router.post("/auth/delete-account", controller.deleteOwnAccount);
  router.post("/auth/forgot-password", controller.forgotPassword);
  router.post("/auth/reset-password", controller.resetPortalPassword);

  // All remaining identity routes require valid authentication
  router.use(authenticate);

  // Strict Admin-only registration of Students, Faculty, Consultant Agents & Admins
  router.post(
    "/auth/register",
    requireRoles(["PLATFORM_ADMIN", "INSTITUTE_ADMIN"]),
    controller.registerManagedUser,
  );

  router.get("/me", controller.getMe);
  router.patch("/me", controller.updateMe);
  router.get("/me/exam-access", controller.getExamAccesses);
  router.post("/me/exam-access", controller.selectExamTrack);
  router.patch("/me/exam-access/:accessId", controller.switchExamYear);

  return router;
}
