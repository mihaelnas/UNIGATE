
import "dotenv/config";

import express from "express";
import cors from "cors";
import helmet from "helmet";
import { createServer } from "node:http";

import healthRoutes from "./routes/health.routes.js";
import vehicleRoutes from "./routes/vehicle.routes.js";
import userRoutes from "./routes/user.routes.js";
import userVehicleRoutes from "./routes/userVehicle.routes.js";
import credentialRoutes from "./routes/credential.routes.js";
import permissionRoutes from "./routes/permission.routes.js";
import accessLogRoutes from "./routes/accessLog.routes.js";
import campusSessionRoutes from "./routes/campusSession.routes.js";
import simulationRoutes from "./routes/simulation.routes.js";
import visitRoutes from "./routes/visit.routes.js";
import authRoutes from "./routes/auth.routes.js";
import simulationEventRoutes from "./routes/simulationEvent.routes.js";
import priorityQueueRoutes from "./routes/priorityQueue.routes.js";
import ocrRoutes from "./routes/ocr.routes.js";
import statisticsRoutes from "./routes/statistics.routes.js";
import { terminateOCRWorker } from "./services/ocr.service.js";
import unknownVehicleRoutes from "./routes/unknownVehicle.routes.js";
import barrierRoutes from "./routes/barrier.routes.js";

import {
  initializeSocket,
  closeSocket,
} from "./sockets/socket.js";

import {
  startOverstayScheduler,
  stopOverstayScheduler,
} from "./simulation/overstayScheduler.js";

import {
  authenticateToken,
  authorizeApiAccess,
} from "./middlewares/auth.middleware.js";

import {
  pool,
  testDatabaseConnection,
} from "./config/database.js";

// =====================================================
// CONFIGURATION
// =====================================================

const app = express();
const httpServer = createServer(app);

const PORT = Number(process.env.PORT) || 3000;
const NODE_ENV = process.env.NODE_ENV || "development";

const configuredOrigins = process.env.CORS_ORIGINS
  ? process.env.CORS_ORIGINS
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  : NODE_ENV === "development"
    ? [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
      ]
    : [];

if (
  NODE_ENV === "production" &&
  configuredOrigins.length === 0
) {
  throw new Error(
    "CORS_ORIGINS doit être configuré en environnement production."
  );
}

// =====================================================
// SÉCURITÉ HTTP
// =====================================================

app.disable("x-powered-by");
app.use(helmet());

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || configuredOrigins.includes(origin)) {
        return callback(null, true);
      }

      const error = new Error("Origine non autorisée.");
      error.statusCode = 403;

      return callback(error);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-Bootstrap-Token",
    ],
    credentials: false,
    optionsSuccessStatus: 204,
  })
);

app.use(express.json({
  limit: "100kb",
  strict: true,
}));

// =====================================================
// SOCKET.IO
// =====================================================

initializeSocket(httpServer, configuredOrigins);

// =====================================================
// ROUTE PRINCIPALE
// =====================================================

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    name: "UniGate API",
    version: "1.0.0",
    status: "online",
  });
});

// =====================================================
// ROUTES PUBLIQUES
// =====================================================

app.use("/api/health", healthRoutes);
app.use("/api/auth", authRoutes);

// =====================================================
// AUTHENTIFICATION DES AUTRES ROUTES
// =====================================================

app.use(
  "/api",
  authenticateToken,
  authorizeApiAccess
);

// =====================================================
// ROUTES PROTÉGÉES
// =====================================================

app.use("/api/vehicles", vehicleRoutes);
app.use("/api/users", userRoutes);
app.use("/api/user-vehicles", userVehicleRoutes);
app.use("/api/credentials", credentialRoutes);
app.use("/api/permissions", permissionRoutes);
app.use("/api/access-logs", accessLogRoutes);
app.use("/api/campus-sessions", campusSessionRoutes);
app.use("/api/simulation", simulationRoutes);
app.use("/api/simulation-events", simulationEventRoutes);
app.use("/api/visits", visitRoutes);
app.use("/api/priority-queue", priorityQueueRoutes);
app.use("/api/ocr", ocrRoutes);
app.use("/api/statistics", statisticsRoutes);
app.use("/api/unknown-vehicles", unknownVehicleRoutes);
app.use("/api/barriers", barrierRoutes);

// =====================================================
// ROUTE INCONNUE
// =====================================================

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route introuvable.",
  });
});

// =====================================================
// GESTION CENTRALISÉE DES ERREURS
// =====================================================

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  console.error("Erreur API :", {
    message: error.message,
    method: req.method,
    path: req.path,
    code: error.code || null,
  });

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "La requête est trop volumineuse.",
    });
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Le format JSON de la requête est invalide.",
    });
  }

  if (error.code === "LIMIT_FILE_SIZE") {
    return res.status(413).json({
      success: false,
      message: "L'image ne doit pas dépasser 5 Mo.",
    });
  }

  if (error.code === "LIMIT_UNEXPECTED_FILE") {
    return res.status(400).json({
      success: false,
      message: "Un seul fichier image est autorisé, dans le champ image.",
    });
  }

  if (
    error.code === "LIMIT_FILE_COUNT" ||
    error.code === "LIMIT_UNEXPECTED_FILE" ||
    error.code === "LIMIT_FIELD_COUNT"
  ) {
    return res.status(400).json({
      success: false,
      message: "Fichier ou champ envoyé invalide.",
    });
  }

  if (error.code === "23505") {
    const messages = {
      uq_vehicles_active_plate:
        "Cette plaque d'immatriculation est déjà utilisée.",
      uq_user_vehicle_relationship:
        "Cette association existe déjà.",
      credentials_credential_value_hash_key:
        "Cet identifiant existe déjà.",
      users_email_key:
        "Cette adresse e-mail est déjà utilisée.",
      users_login_name_key:
        "Ce nom de connexion est déjà utilisé.",
      users_university_number_key:
        "Ce numéro universitaire est déjà utilisé.",
    };

    return res.status(409).json({
      success: false,
      message:
        messages[error.constraint] ||
        "Une valeur unique existe déjà.",
    });
  }

  if (error.code === "23503") {
    return res.status(400).json({
      success: false,
      message: "Une référence liée à cette opération est invalide.",
    });
  }

  if (error.code === "23514") {
    return res.status(400).json({
      success: false,
      message: "Les données ne respectent pas les règles autorisées.",
    });
  }

  if (error.code === "23502") {
    return res.status(400).json({
      success: false,
      message: "Un champ obligatoire est manquant.",
    });
  }

  if (error.code === "22P02") {
    return res.status(400).json({
      success: false,
      message: "Le format d'une donnée est invalide.",
    });
  }

  const statusCode =
    Number.isInteger(error.statusCode) &&
    error.statusCode >= 400 &&
    error.statusCode < 500
      ? error.statusCode
      : 500;

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode < 500
        ? error.message
        : "Une erreur interne est survenue.",
  });
});

// =====================================================
// DÉMARRAGE DU SERVEUR
// =====================================================

let server;
let isShuttingDown = false;

async function startServer() {
  try {
    await testDatabaseConnection();

    startOverstayScheduler();

    server = httpServer.listen(PORT, () => {
      console.log("--------------------------------");
      console.log("       UNIGATE BACKEND");
      console.log("--------------------------------");
      console.log(`API : http://localhost:${PORT}`);
      console.log(`Health : http://localhost:${PORT}/api/health`);
      console.log("Socket.IO : activé");
      console.log("PostgreSQL : connecté");
      console.log(`Environnement : ${NODE_ENV}`);
      console.log("--------------------------------");
    });

    server.on("error", (error) => {
      console.error("Erreur du serveur HTTP :", error.message);
      process.exitCode = 1;
    });
  } catch (error) {
    console.error(
      "Impossible de démarrer UniGate :",
      error.message
    );

    await terminateOCRWorker();
    await closeSocket();
    await pool.end();

    process.exitCode = 1;
  }
}

// =====================================================
// ARRÊT PROPRE DU SERVEUR
// =====================================================


async function shutdown(signal) {
  if (isShuttingDown) return;

  isShuttingDown = true;

  console.log(`\n${signal} reçu : arrêt de UniGate...`);

  try {
    // 1. Arrêter le planificateur et attendre sa dernière vérification.
    await stopOverstayScheduler();

    // 2. Fermer Socket.IO et les connexions HTTP associées.
    await closeSocket();

    // 3. Terminer le worker OCR après ses traitements en attente.
    await terminateOCRWorker();

    // 4. Fermer PostgreSQL en dernier.
    await pool.end();

    console.log(
      "Serveur HTTP, Socket.IO, OCR et PostgreSQL arrêtés proprement."
    );

    process.exitCode = 0;
  } catch (error) {
    console.error(
      "Erreur pendant l'arrêt :",
      error.message
    );

    process.exitCode = 1;
  }
}


process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));

startServer();

export { app, httpServer };
