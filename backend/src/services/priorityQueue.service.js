
import { pool } from "../config/database.js";
import { emitSimulationUpdate } from "../sockets/socketEvents.js";

import * as queueRepository from "../repositories/priorityQueue.repository.js";
import * as simulationRepository from "../repositories/simulation.repository.js";

function serviceError(message, statusCode = 400) {
  return Object.assign(new Error(message), { statusCode });
}

function validId(value) {
  return /^[1-9]\d*$/.test(String(value ?? ""));
}

function normalizeText(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function notifyQueue(direction, queueEntry = null) {
  try {
    emitSimulationUpdate("queue:updated", {
      direction,
      queue_entry: queueEntry,
    });
  } catch (error) {
    console.error("[QUEUE] Notification Socket.IO impossible :", error.message);
  }
}

async function transaction(callback) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await callback(client);

    await client.query("COMMIT");

    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {}

    throw error;
  } finally {
    client.release();
  }
}

export async function enqueue(body = {}) {
  const {
    vehicle_id,
    direction,
    usage_type = null,
  } = body;

  if (!validId(vehicle_id)) {
    throw serviceError("Identifiant du véhicule invalide.");
  }

  if (!["entry", "exit"].includes(direction)) {
    throw serviceError("Direction invalide.");
  }

  const result = await transaction(async (client) => {
    const barrier = await queueRepository.findBarrierForQueue(
      client,
      direction
    );

    if (!barrier || !barrier.is_enabled) {
      throw serviceError("Barrière indisponible.", 409);
    }

    const vehicle = await queueRepository.findVehicleForQueue(
      client,
      vehicle_id
    );

    if (!vehicle || !vehicle.is_active) {
      throw serviceError("Véhicule introuvable ou désactivé.", 404);
    }

    const category = normalizeText(vehicle.category_name);
    const isTaxi = category === "taxi";
    const isPriority = category === "vehicule d'urgence";

    if (direction === "entry") {
      if (isTaxi && !["dropoff", "parking"].includes(usage_type)) {
        throw serviceError(
          "Pour un taxi, précisez usage_type : dropoff ou parking."
        );
      }

      if (!isTaxi && usage_type !== null) {
        throw serviceError(
          "usage_type est réservé aux véhicules taxi."
        );
      }

      const activeSession = await queueRepository.findActiveSession(
        client,
        vehicle_id
      );

      if (activeSession) {
        throw serviceError(
          "Ce véhicule possède déjà une session active sur le campus.",
          409
        );
      }

      const permission =
        await simulationRepository.findValidPermissionForUpdate(
          client,
          vehicle_id,
          usage_type
        );

      if (!permission) {
        throw serviceError(
          "Aucune autorisation valide pour ce véhicule.",
          403
        );
      }
    } else {
      if (usage_type !== null) {
        throw serviceError(
          "usage_type ne s'applique pas à la sortie."
        );
      }

      const activeSession = await queueRepository.findActiveSession(
        client,
        vehicle_id
      );

      if (!activeSession) {
        throw serviceError(
          "Aucune session active pour ce véhicule.",
          403
        );
      }
    }

    const existing = await queueRepository.findActiveQueueEntry(
      client,
      vehicle_id,
      direction
    );

    if (existing) {
      return {
        success: true,
        already_queued: true,
        queue_entry: existing,
        changed: false,
      };
    }

    const queueEntry = await queueRepository.insertQueueEntry(client, {
      barrierId: barrier.barrier_id,
      vehicleId: vehicle_id,
      direction,
      isPriority,
      usageType: usage_type,
    });

    return {
      success: true,
      message: isPriority
        ? "Véhicule d'urgence ajouté en priorité."
        : "Véhicule ajouté à la file d'attente.",
      queue_entry: queueEntry,
      changed: true,
    };
  });

  if (result.changed) {
    notifyQueue(direction, result.queue_entry);
  }

  delete result.changed;

  return result;
}

export async function getQueue(direction) {
  if (!["entry", "exit"].includes(direction)) {
    throw serviceError("Direction invalide.");
  }

  const entries = await queueRepository.listQueue(direction);

  return {
    success: true,
    direction,
    count: entries.length,
    queue: entries,
  };
}

export async function callNext(direction) {
  if (!["entry", "exit"].includes(direction)) {
    throw serviceError("Direction invalide.");
  }

  const result = await transaction(async (client) => {
    const barrier = await queueRepository.findBarrierForQueue(
      client,
      direction
    );

    if (!barrier || !barrier.is_enabled) {
      throw serviceError("Barrière indisponible.", 409);
    }

    if (barrier.state !== "closed") {
      throw serviceError(
        "La barrière doit être fermée avant d'appeler le véhicule suivant.",
        409
      );
    }

    const alreadyCalled = await queueRepository.findCalledEntry(
      client,
      barrier.barrier_id
    );

    if (alreadyCalled) {
      return {
        success: true,
        message: "Un véhicule est déjà appelé.",
        queue_entry: alreadyCalled,
        changed: false,
      };
    }

    const next = await queueRepository.findNextWaiting(
      client,
      barrier.barrier_id
    );

    if (!next) {
      return {
        success: true,
        message: "La file d'attente est vide.",
        queue_entry: null,
        changed: false,
      };
    }

    const called = await queueRepository.markEntryCalled(
      client,
      next.queue_id
    );

    if (!called) {
      throw serviceError(
        "Impossible d'appeler le véhicule suivant. Réessayez.",
        409
      );
    }

    return {
      success: true,
      message: "Véhicule suivant appelé.",
      queue_entry: called,
      changed: true,
    };
  });

  if (result.changed) {
    notifyQueue(direction, result.queue_entry);
  }

  delete result.changed;

  return result;
}

export async function cancelQueueEntry(queueId) {
  if (!validId(queueId)) {
    throw serviceError("Identifiant de file invalide.");
  }

  const result = await transaction(async (client) => {
    const cancelled = await queueRepository.cancelEntry(
      client,
      queueId
    );

    if (!cancelled) {
      throw serviceError(
        "Entrée introuvable ou déjà appelée. Seules les entrées en attente peuvent être annulées.",
        409
      );
    }

    return {
      success: true,
      message: "Entrée retirée de la file.",
      queue_entry: cancelled,
    };
  });

  notifyQueue(result.queue_entry.direction, result.queue_entry);

  return result;
}
