
import { Router } from "express";
import * as controller from "../controllers/user.controller.js";
import { asyncHandler } from "../middlewares/asyncHandler.js";

const router = Router();

router.get("/", asyncHandler(controller.getUsers));
router.get("/:id", asyncHandler(controller.getUser));
router.post("/", asyncHandler(controller.createUser));
router.patch("/:id", asyncHandler(controller.updateUser));
router.delete("/:id", asyncHandler(controller.deactivateUser));

export default router;
