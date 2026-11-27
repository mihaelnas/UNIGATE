import { Router } from "express";

import * as controller from "../controllers/accessLog.controller.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const router = Router();

router.get("/", asyncHandler(controller.getAccessLogs));
router.get(
  "/export/csv",
  asyncHandler(controller.exportAccessLogs)
);
router.get("/:id", asyncHandler(controller.getAccessLog));

export default router;
