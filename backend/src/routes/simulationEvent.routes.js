
import { Router } from "express";
import * as controller from "../controllers/simulationEvent.controller.js";

const router = Router();

router.get("/", controller.getAll);
router.get("/export/csv", controller.exportCSV);
router.get("/:id", controller.getOne);

export default router;
