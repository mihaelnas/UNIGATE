
import { Router } from "express";

import {
  identifyVehicle,
  evaluateAccess,
  openBarrierController,
  confirmPassageController,
  manualOpenBarrierController,
  manualCloseBarrierController,
  clearBarrierObstructionController,
} from "../controllers/simulation.controller.js";

import { requireRoles } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(requireRoles("admin", "operator"));

router.post("/identify", identifyVehicle);
router.post("/evaluate", evaluateAccess);
router.post("/open-barrier", openBarrierController);
router.post("/confirm-passage", confirmPassageController);
router.post("/manual-open", manualOpenBarrierController);
router.post("/manual-close", manualCloseBarrierController);
router.post("/clear-obstruction", clearBarrierObstructionController);

export default router;
