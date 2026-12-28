import { Router } from "express";
import { BatchesController } from "./batches.controller";
import { BatchesService } from "./batches.service";
import { authenticate } from "../../middleware/authenticate";
import { requireRoles } from "../../middleware/require-permission";

export function createBatchesRouter(service?: BatchesService): Router {
  const router = Router();
  const controller = new BatchesController(service);

  router.use(authenticate);

  router.get("/", controller.listBatches);
  router.post("/", requireRoles(["INSTITUTE_ADMIN", "PLATFORM_ADMIN"]), controller.createBatch);
  router.delete(
    "/:batchId",
    requireRoles(["INSTITUTE_ADMIN", "PLATFORM_ADMIN"]),
    controller.deleteBatch,
  );
  router.post("/:batchId/enroll", requireRoles(["STUDENT"]), controller.enrollBatch);

  return router;
}
