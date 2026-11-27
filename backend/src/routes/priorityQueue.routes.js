import { Router } from "express";
import {
  enqueue,
  getQueue,
  callNext,
  cancelQueueEntry,
} from "../controllers/priorityQueue.controller.js";
import { requireRoles } from "../middlewares/auth.middleware.js";

const router = Router();

router.use(requireRoles("admin", "operator"));

router.get("/", getQueue);
router.post("/", enqueue);
router.post("/next", callNext);
router.delete("/:queueId", cancelQueueEntry);

export default router;