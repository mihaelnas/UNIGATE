
import { Router } from "express";

import * as controller from "../controllers/permission.controller.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";
import { requireRoles } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/", asyncHandler(controller.getPermissions));
router.get("/:id", asyncHandler(controller.getPermission));

router.post(
  "/",
  requireRoles("admin", "operator"),
  asyncHandler(controller.createPermission)
);

router.patch(
  "/:id",
  requireRoles("admin", "operator"),
  asyncHandler(controller.updatePermission)
);

export default router;
