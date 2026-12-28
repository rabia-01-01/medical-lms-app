import { Router } from "express";
import { ResourcesController } from "./resources.controller";
import { ResourcesService } from "./resources.service";
import { authenticate } from "../../middleware/authenticate";
import { requireRoles } from "../../middleware/require-permission";

export function createResourcesRouter(service?: ResourcesService): Router {
  const router = Router();
  const controller = new ResourcesController(service);

  // Signed URL verification endpoint (HMAC & 60s expiry verified)
  router.get("/signed-download", controller.verifySignedDownload);

  // Authenticated resource operations
  router.use(authenticate);

  router.get("/", controller.listResources);
  router.get("/:resourceId", controller.getResource);

  router.post(
    "/",
    requireRoles(["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.createResource,
  );
  router.post(
    "/:resourceId/publish",
    requireRoles(["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.publishResource,
  );
  router.delete(
    "/:resourceId",
    requireRoles(["FACULTY", "INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.deleteResource,
  );

  return router;
}
