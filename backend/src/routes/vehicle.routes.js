
import { Router } from "express";
import * as controller from "../controllers/vehicle.controller.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const router = Router();

router.get("/", asyncHandler(controller.getVehicles));
router.get("/:id", asyncHandler(controller.getVehicle));
router.post("/", asyncHandler(controller.createVehicle));
router.patch("/:id", asyncHandler(controller.updateVehicle));
router.delete("/:id", asyncHandler(controller.deactivateVehicle));

export default router;
