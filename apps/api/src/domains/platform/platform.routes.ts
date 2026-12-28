import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { requireRoles } from "../../middleware/require-permission";
import { PlatformController } from "./platform.controller";
import { PlatformService } from "./platform.service";

const ADMIN_ROLES = ["INSTITUTE_ADMIN", "PLATFORM_ADMIN"] as const;

export function createGrowthRouter(service?: PlatformService): Router {
  const router = Router();
  const controller = new PlatformController(service);

  router.use(authenticate);

  router.get("/plans", controller.listPlans);
  router.post("/plans", requireRoles([...ADMIN_ROLES]), controller.createPlan);
  router.delete("/plans/:code", requireRoles([...ADMIN_ROLES]), controller.deletePlan);

  router.get("/subscriptions/me", controller.getMySubscription);
  router.get("/payments/me", controller.listMyPayments);
  router.post("/checkout", controller.checkout);

  router.get("/coupons", controller.listCoupons);
  router.post("/coupons/validate", controller.validateDiscount);
  router.post("/coupons", requireRoles([...ADMIN_ROLES]), controller.createCoupon);
  router.patch(
    "/coupons/:id/status",
    requireRoles([...ADMIN_ROLES]),
    controller.toggleCouponStatus,
  );
  router.delete("/coupons/:id", requireRoles([...ADMIN_ROLES]), controller.deleteCoupon);

  router.get("/institutes", controller.listInstitutes);
  router.post("/institutes", requireRoles([...ADMIN_ROLES]), controller.onboardInstitute);
  router.patch(
    "/institutes/:id/status",
    requireRoles([...ADMIN_ROLES]),
    controller.updateInstituteStatus,
  );
  router.delete("/institutes/:id", requireRoles([...ADMIN_ROLES]), controller.deleteInstitute);

  router.get("/admin/users", requireRoles([...ADMIN_ROLES]), controller.listAdminUsers);
  router.post("/admin/users", requireRoles([...ADMIN_ROLES]), controller.createAdminUser);
  router.post(
    "/admin/users/:id/reset-code",
    requireRoles([...ADMIN_ROLES]),
    controller.issuePasswordResetCode,
  );
  router.post(
    "/admin/users/:id/reset-password",
    requireRoles([...ADMIN_ROLES]),
    controller.adminResetUserPassword,
  );
  router.post(
    "/admin/users/:id/suspend-admin",
    requireRoles([...ADMIN_ROLES]),
    controller.suspendAdminAccount,
  );
  router.post(
    "/admin/users/:id/approve",
    requireRoles([...ADMIN_ROLES]),
    controller.approveAdminUser,
  );
  router.patch(
    "/admin/users/:id/status",
    requireRoles([...ADMIN_ROLES]),
    controller.updateAdminUserStatus,
  );
  router.delete("/admin/users/:id", requireRoles([...ADMIN_ROLES]), controller.deleteAdminUser);

  router.get("/admin/payments", requireRoles([...ADMIN_ROLES]), controller.listAllPayments);
  router.post("/admin/payments", requireRoles([...ADMIN_ROLES]), controller.createAdminPayment);
  router.delete(
    "/admin/payments/:id",
    requireRoles([...ADMIN_ROLES]),
    controller.deleteAdminPayment,
  );

  return router;
}
