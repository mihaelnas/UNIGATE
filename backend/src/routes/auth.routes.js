import { Router } from "express";

import * as controller from "../controllers/auth.controller.js";
import {
  authenticateToken,
  requireRoles,
} from "../middlewares/auth.middleware.js";
import { rateLimit } from "../middlewares/rateLimit.middleware.js";

const router = Router();

const loginLimiter = rateLimit({
  limit: 10,
  windowMs: 15 * 60 * 1000,
  message: "Trop de tentatives de connexion. Réessayez dans 15 minutes.",
});

const bootstrapLimiter = rateLimit({
  limit: 3,
  windowMs: 60 * 60 * 1000,
  message: "Trop de tentatives d'initialisation administrateur.",
});

router.post("/bootstrap", bootstrapLimiter, controller.bootstrap);
router.post("/login", loginLimiter, controller.login);

router.get("/me", authenticateToken, controller.me);

router.post(
  "/users/:id/password",
  authenticateToken,
  requireRoles("admin"),
  controller.setPassword
);

export default router;
