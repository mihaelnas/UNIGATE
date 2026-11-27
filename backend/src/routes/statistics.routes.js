
import { Router } from "express";

import * as controller from "../controllers/statistics.controller.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const router = Router();

router.get("/dashboard", asyncHandler(controller.getDashboardStatistics));
router.get("/reports/daily", asyncHandler(controller.getDailyReport));
router.get("/reports/decisions", asyncHandler(controller.getDecisionReport));
router.get("/reports/peak-hours", asyncHandler(controller.getPeakHourReport));
router.get("/reports/denial-reasons", asyncHandler(controller.getDenialReasonReport));

export default router;
