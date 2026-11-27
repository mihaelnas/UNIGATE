
import { getIO } from "./socket.js";

const ALLOWED_EVENTS = new Set([
  "barrier:updated",
  "access:decided",
  "passage:confirmed",
  "vehicle:entered",
  "vehicle:exited",
  "obstruction:detected",
  "obstruction:cleared",
  "overstay:detected",
  "queue:updated",
]);

export function emitToAll(eventName, payload) {
  getIO().emit(eventName, payload);
}

export function emitToRole(role, eventName, payload) {
  getIO().to(`role:${role}`).emit(eventName, payload);
}

export function emitToUser(userId, eventName, payload) {
  getIO().to(`user:${userId}`).emit(eventName, payload);
}

export function emitSimulationUpdate(eventName, payload = {}) {
  if (!ALLOWED_EVENTS.has(eventName)) {
    throw new Error(`Événement Socket.IO non autorisé : ${eventName}`);
  }

  getIO().emit(eventName, {
    ...payload,
    emitted_at: new Date().toISOString(),
  });
}
