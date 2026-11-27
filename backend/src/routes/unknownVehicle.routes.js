
import { Router } from "express";
import * as controller from "../controllers/unknownVehicle.controller.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";
import { requireRoles } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(requireRoles("admin", "operator"));

router.get("/", asyncHandler(controller.getRequests));
router.get("/:id", asyncHandler(controller.getRequest));
router.post("/", asyncHandler(controller.createRequest));
router.patch("/:id/decision", asyncHandler(controller.decideRequest));

export default router;
