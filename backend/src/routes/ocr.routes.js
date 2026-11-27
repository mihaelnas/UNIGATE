import { Router } from "express";

import { recognizePlateImage } from "../controllers/ocr.controller.js";
import { uploadPlateImage } from "../middlewares/upload.middleware.js";
import { requireRoles } from "../middlewares/auth.middleware.js";

const router = Router();

router.post(
  "/recognize",
  requireRoles("admin", "operator"),
  uploadPlateImage,
  recognizePlateImage
);

export default router;