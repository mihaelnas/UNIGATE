
import { Router } from "express";

import * as controller from "../controllers/credential.controller.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";
import { requireRoles } from "../middlewares/auth.middleware.js";

const router = Router();

router.get("/", asyncHandler(controller.getCredentials));
router.get("/:id", asyncHandler(controller.getCredential));

router.post(
  "/",
  requireRoles("admin", "operator"),
  asyncHandler(controller.createCredential)
);

router.patch(
  "/:id",
  requireRoles("admin", "operator"),
  asyncHandler(controller.updateCredential)
);

export default router;
