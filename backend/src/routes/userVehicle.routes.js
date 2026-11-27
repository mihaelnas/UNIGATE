
import { Router } from "express";
import * as controller from "../controllers/userVehicle.controller.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const router = Router();

router.get("/", asyncHandler(controller.getAssociations));
router.get("/:id", asyncHandler(controller.getAssociation));
router.post("/", asyncHandler(controller.createAssociation));
router.patch("/:id", asyncHandler(controller.updateAssociation));

export default router;
