import { Router } from "express";

import * as controller from "../controllers/campusSession.controller.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const router = Router();

router.get("/", asyncHandler(controller.getCampusSessions));

router.get(
  "/export/csv",
  asyncHandler(controller.exportCampusSessions)
);

router.get("/:id", asyncHandler(controller.getCampusSession));

export default router;
