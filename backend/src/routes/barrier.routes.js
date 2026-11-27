
import { Router } from "express";
import * as controller from "../controllers/barrier.controller.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";
import { requireRoles } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/", asyncHandler(controller.listBarriers));

router.patch(
  "/:barrierId/status",
  requireRoles("admin"),
  asyncHandler(controller.changeBarrierStatus)
);

export default router;
