import { Request, Response } from "express";
import {
  AdminCreatePaymentSchema,
  AdminCreateUserSchema,
  CreateCheckoutSchema,
  CreateCouponSchema,
  CreatePlanSchema,
  OnboardInstituteSchema,
  PlanAudienceEnum,
  UpdateInstituteStatusSchema,
  ValidateDiscountSchema,
} from "@MedPrep/api-contracts";
import {
  PlatformConflictError,
  PlatformForbiddenError,
  PlatformNotFoundError,
  PlatformService,
} from "./platform.service";

export class PlatformController {
  constructor(private readonly service: PlatformService = new PlatformService()) {}

  listPlans = async (req: Request, res: Response): Promise<void> => {
    try {
      const parsed = req.query.audience
        ? PlanAudienceEnum.safeParse(String(req.query.audience))
        : null;
      const plans = await this.service.listPlans(parsed?.success ? parsed.data : undefined);
      res.status(200).json({ success: true, data: plans, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  createPlan = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = CreatePlanSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid plan payload",
          },
        });
        return;
      }
      const created = await this.service.createPlan(req.user, parsed.data);
      res.status(201).json({ success: true, data: created, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  deletePlan = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const result = await this.service.deletePlan(req.user, req.params.code);
      res.status(200).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  getMySubscription = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const sub = await this.service.getMySubscription(req.user);
      res.status(200).json({ success: true, data: sub, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  listMyPayments = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const payments = await this.service.listMyPayments(req.user);
      res.status(200).json({ success: true, data: payments, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  validateDiscount = async (req: Request, res: Response): Promise<void> => {
    try {
      const parsed = ValidateDiscountSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid discount validation payload",
          },
        });
        return;
      }
      const { preview } = await this.service.validateDiscount(parsed.data);
      res.status(200).json({ success: true, data: preview, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  checkout = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = CreateCheckoutSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid checkout payload",
            details: parsed.error.format(),
          },
        });
        return;
      }
      const result = await this.service.checkoutPlan(req.user, parsed.data);
      res.status(201).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  listCoupons = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const list = await this.service.listCoupons(req.user);
      res.status(200).json({ success: true, data: list, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  createCoupon = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = CreateCouponSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid coupon payload",
          },
        });
        return;
      }
      const created = await this.service.createCoupon(req.user, parsed.data);
      res.status(201).json({ success: true, data: created, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  toggleCouponStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const isActive = Boolean(req.body?.isActive);
      const updated = await this.service.toggleCouponStatus(req.user, req.params.id, isActive);
      res.status(200).json({ success: true, data: updated, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  deleteCoupon = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const result = await this.service.deleteCoupon(req.user, req.params.id);
      res.status(200).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  listAdminUsers = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const users = await this.service.listAdminUsers(req.user);
      res.status(200).json({ success: true, data: users, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  createAdminUser = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = AdminCreateUserSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid user payload",
          },
        });
        return;
      }
      const created = await this.service.createAdminUser(req.user, parsed.data);
      res.status(201).json({ success: true, data: created, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  deleteAdminUser = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const result = await this.service.deleteAdminUser(req.user, req.params.id);
      res.status(200).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  issuePasswordResetCode = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const result = await this.service.issuePasswordResetCode(req.user, req.params.id);
      res.status(200).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  adminResetUserPassword = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const newPassword =
        typeof req.body?.newPassword === "string" ? req.body.newPassword.trim() : "";
      if (newPassword.length < 6) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: "New password must be at least 6 characters",
          },
        });
        return;
      }
      const updated = await this.service.adminResetUserPassword(
        req.user,
        req.params.id,
        newPassword,
      );
      res.status(200).json({ success: true, data: updated, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  suspendAdminAccount = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const result = await this.service.suspendAdminAccount(req.user, req.params.id);
      res.status(200).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  approveAdminUser = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const updated = await this.service.approveAdminUser(req.user, req.params.id);
      res.status(200).json({ success: true, data: updated, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  updateAdminUserStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const status = req.body?.status;
      if (status !== "ACTIVE" && status !== "PENDING" && status !== "SUSPENDED") {
        res.status(400).json({
          success: false,
          error: { code: "VALIDATION_FAILED", message: "Status must be ACTIVE, PENDING, or SUSPENDED" },
        });
        return;
      }
      const updated = await this.service.updateAdminUserStatus(req.user, req.params.id, status);
      res.status(200).json({ success: true, data: updated, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  listAllPayments = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const list = await this.service.listAllPayments(req.user);
      res.status(200).json({ success: true, data: list, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  createAdminPayment = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = AdminCreatePaymentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid payment payload",
          },
        });
        return;
      }
      const created = await this.service.createAdminPayment(req.user, parsed.data);
      res.status(201).json({ success: true, data: created, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  deleteAdminPayment = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const result = await this.service.deleteAdminPayment(req.user, req.params.id);
      res.status(200).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  listInstitutes = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const list = await this.service.listInstitutes(req.user);
      res.status(200).json({ success: true, data: list, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  onboardInstitute = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = OnboardInstituteSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: {
            code: "VALIDATION_FAILED",
            message: parsed.error.issues[0]?.message || "Invalid institute payload",
            details: parsed.error.format(),
          },
        });
        return;
      }
      const created = await this.service.onboardInstitute(req.user, parsed.data);
      res.status(201).json({ success: true, data: created, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  updateInstituteStatus = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const parsed = UpdateInstituteStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: { code: "VALIDATION_FAILED", message: "Invalid status payload" },
        });
        return;
      }
      const updated = await this.service.updateInstituteStatus(
        req.user,
        req.params.id,
        parsed.data.status,
      );
      res.status(200).json({ success: true, data: updated, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  deleteInstitute = async (req: Request, res: Response): Promise<void> => {
    try {
      if (!req.user) {
        res
          .status(401)
          .json({ success: false, error: { code: "UNAUTHORIZED", message: "Auth required" } });
        return;
      }
      const result = await this.service.deleteInstitute(req.user, req.params.id);
      res.status(200).json({ success: true, data: result, timestamp: new Date().toISOString() });
    } catch (err: unknown) {
      this.handleError(res, err);
    }
  };

  private handleError(res: Response, err: unknown): void {
    if (err instanceof PlatformForbiddenError) {
      res.status(403).json({
        success: false,
        error: { code: "FORBIDDEN_ACCESS", message: err.message },
      });
      return;
    }
    if (err instanceof PlatformNotFoundError) {
      res.status(404).json({
        success: false,
        error: { code: "NOT_FOUND", message: err.message },
      });
      return;
    }
    if (err instanceof PlatformConflictError) {
      res.status(409).json({
        success: false,
        error: { code: "CONFLICT", message: err.message },
      });
      return;
    }
    const message = err instanceof Error ? err.message : "Growth platform error";
    res.status(400).json({
      success: false,
      error: { code: "BAD_REQUEST", message },
    });
  }
}
