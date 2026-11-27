
import { Router } from "express";

import * as controller from "../controllers/visit.controller.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";
import { requireRoles } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/", asyncHandler(controller.getVisits));
router.get("/:id", asyncHandler(controller.getVisit));

router.post(
  "/",
  requireRoles("admin", "operator"),
  asyncHandler(controller.createVisit)
);

router.post(
  "/:id/approve",
  requireRoles("admin", "operator"),
  asyncHandler(controller.approveVisit)
);

router.post(
  "/:id/reject",
  requireRoles("admin", "operator"),
  asyncHandler(controller.rejectVisit)
);

router.post(
  "/:id/check-in",
  requireRoles("admin", "operator"),
  asyncHandler(controller.checkInVisit)
);

router.post(
  "/:id/check-out",
  requireRoles("admin", "operator"),
  asyncHandler(controller.checkOutVisit)
);

router.post(
  "/:id/cancel",
  requireRoles("admin", "operator"),
  asyncHandler(controller.cancelVisit)
);

export default router;
