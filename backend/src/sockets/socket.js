
import { Server } from "socket.io";
import * as authService from "../services/auth.service.js";

let ioInstance = null;

function extractToken(socket) {
  const token = socket.handshake.auth?.token;

  if (typeof token === "string" && token.trim()) {
    return token.trim();
  }

  const authorization = socket.handshake.headers.authorization;

  if (
    typeof authorization === "string" &&
    authorization.startsWith("Bearer ")
  ) {
    return authorization.slice(7).trim();
  }

  return null;
}

export function initializeSocket(httpServer, allowedOrigins = []) {
  if (ioInstance) {
    throw new Error("Socket.IO est déjà initialisé.");
  }

  const io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }

        return callback(new Error("Origine Socket.IO non autorisée."));
      },
      methods: ["GET", "POST"],
      credentials: false,
    },
    transports: ["websocket", "polling"],
    serveClient: false,
  });

  io.use(async (socket, next) => {
    try {
      const token = extractToken(socket);

      if (!token) {
        return next(new Error("Authentification requise."));
      }

      const payload = authService.verifyAccessToken(token);

      if (
        !payload.sub ||
        !/^[1-9]\d*$/.test(String(payload.sub))
      ) {
        return next(new Error("Jeton invalide."));
      }

      const user = await authService.getCurrentUser(payload.sub);

      socket.data.user = {
        user_id: user.user_id,
        full_name: user.full_name,
        login_name: user.login_name,
        role: user.role,
      };

      socket.data.tokenExpiresAt = payload.exp || null;

      next();
    } catch {
      next(new Error("Authentification invalide ou expirée."));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user;

    socket.join(`user:${user.user_id}`);
    socket.join(`role:${user.role}`);

    console.log(
      `[SOCKET] Connexion utilisateur ${user.user_id} (${user.role})`
    );

    socket.emit("connection:ready", {
      success: true,
      user,
      connected_at: new Date().toISOString(),
    });

    const expirationTimer = socket.data.tokenExpiresAt
      ? setTimeout(() => {
          socket.emit("auth:expired", {
            message: "Votre session a expiré.",
          });
          socket.disconnect(true);
        }, Math.max(0, socket.data.tokenExpiresAt * 1000 - Date.now()))
      : null;

    socket.on("disconnect", (reason) => {
      if (expirationTimer) clearTimeout(expirationTimer);

      console.log(
        `[SOCKET] Déconnexion utilisateur ${user.user_id} (${reason})`
      );
    });
  });

  ioInstance = io;
  return io;
}

export function getIO() {
  if (!ioInstance) {
    throw new Error("Socket.IO n'est pas initialisé.");
  }

  return ioInstance;
}

export function closeSocket() {
  if (!ioInstance) return Promise.resolve();

  const currentIO = ioInstance;
  ioInstance = null;

  return new Promise((resolve) => {
    currentIO.close(() => resolve());
  });
}
