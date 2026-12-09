import { Router } from "express";
import { AnalyticsController } from "./analytics.controller";
import { AnalyticsService } from "./analytics.service";
import { authenticate } from "../../middleware/authenticate";

export function createAnalyticsRouter(service?: AnalyticsService): Router {
  const router = Router();
  const controller = new AnalyticsController(service);

  router.use(authenticate);

  router.get("/overview", controller.getOverview);
  router.get("/radar", controller.getRadar);
  router.get("/revisions", controller.getRevisions);

  return router;
}
