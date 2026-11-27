import * as authService from "../services/auth.service.js";

export async function authenticateToken(req, res, next) {
  try {
    const authorization = req.headers.authorization;

    if (
      typeof authorization !== "string" ||
      !authorization.startsWith("Bearer ")
    ) {
      return res.status(401).json({
        success: false,
        message: "Authentification requise.",
      });
    }

    const token = authorization.slice(7).trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Jeton d'authentification manquant.",
      });
    }

    const payload = authService.verifyAccessToken(token);

    if (!payload.sub || !/^[1-9]\d*$/.test(payload.sub)) {
      return res.status(401).json({
        success: false,
        message: "Jeton invalide.",
      });
    }

    // Vérifie à chaque requête que le compte est toujours actif.
    const user = await authService.getCurrentUser(payload.sub);

    req.user = user;
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" ||
        error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Jeton invalide ou expiré.",
      });
    }

    next(error);
  }
}

export function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Vous n'avez pas les droits nécessaires.",
      });
    }

    next();
  };
}

export function authorizeApiAccess(req, res, next) {
  const method = req.method.toUpperCase();
  const isReadOnly = ["GET", "HEAD", "OPTIONS"].includes(method);

  // La gestion des comptes et des rôles est réservée aux admins.
  const path = req.originalUrl.split("?")[0];

  if (
    path.startsWith("/api/users") &&
    !isReadOnly &&
    req.user.role !== "admin"
  ) {
    return res.status(403).json({
      success: false,
      message: "Seul un administrateur peut gérer les utilisateurs.",
    });
  }

  // Les lecteurs peuvent consulter, mais pas modifier les données.
  if (!isReadOnly && req.user.role === "viewer") {
    return res.status(403).json({
      success: false,
      message: "Le rôle viewer dispose uniquement des droits de lecture.",
    });
  }

  if (!["admin", "operator", "viewer"].includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: "Rôle utilisateur non autorisé.",
    });
  }

  next();
}
