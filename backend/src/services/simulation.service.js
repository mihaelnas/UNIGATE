import { pool } from "../config/database.js";
import { emitSimulationUpdate } from "../sockets/socketEvents.js";
import * as credentialRepository from "../repositories/credential.repository.js";
import * as simulationRepository from "../repositories/simulation.repository.js";
import { hashCredential } from "../utils/credentialHash.js";

// --------------------------------------------------
// Erreurs et validations
// --------------------------------------------------

function serviceError(message, statusCode = 400) {
  return Object.assign(new Error(message), { statusCode });
}

function normalizeCategory(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function normalizePlateValue(value) {
  return String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

const BIGINT_MAX = 9223372036854775807n;

function isPositiveInteger(value) {
  if (typeof value === "number") {
    return Number.isSafeInteger(value) && value > 0;
  }

  if (typeof value === "bigint") {
    return value > 0n && value <= BIGINT_MAX;
  }

  if (typeof value === "string" && /^[1-9]\d*$/.test(value)) {
    return BigInt(value) <= BIGINT_MAX;
  }

  return false;
}

function validateDirection(direction) {
  if (!["entry", "exit"].includes(direction)) {
    throw serviceError("Direction invalide. Utilise entry ou exit.");
  }
}

function validateOperator(operatorUserId) {
  if (
    operatorUserId !== null &&
    operatorUserId !== undefined &&
    !isPositiveInteger(operatorUserId)
  ) {
    throw serviceError("Identifiant de l'opérateur invalide.");
  }
}

// --------------------------------------------------
// Transaction PostgreSQL
// --------------------------------------------------

async function withTransaction(callback) {
  const client = await pool.connect();
  client.unigateSocketEvents = [];

  try {
    await client.query("BEGIN");

    const result = await callback(client);

    await client.query("COMMIT");

    // Les notifications partent uniquement après le COMMIT.
    for (const event of client.unigateSocketEvents) {
      try {
        const eventMap = {
          access_denied: "access:decided",

          barrier_opening: "barrier:updated",
          barrier_opened: "barrier:updated",
          manual_barrier_opened: "barrier:updated",

          barrier_closing: "barrier:updated",
          barrier_closed: "barrier:updated",
          manual_barrier_closed: "barrier:updated",

          passage_confirmed: "passage:confirmed",

          vehicle_entered: "vehicle:entered",
          vehicle_exited: "vehicle:exited",

          barrier_obstructed: "obstruction:detected",
          manual_barrier_obstructed: "obstruction:detected",
          barrier_obstruction_cleared: "obstruction:cleared",

          queue_updated: "queue:updated",
        };

        const socketEvent = eventMap[event.event_type];

        if (socketEvent) {
          emitSimulationUpdate(socketEvent, {
            event_id: event.event_id,
            barrier_id: event.barrier_id,
            event_type: event.event_type,
            event_data: event.event_data,
            occurred_at: event.occurred_at,
            queue_entry: event.queue_entry ?? null,
          });
        }
      } catch (socketError) {
        console.error(
          "[SOCKET] Échec de notification :",
          socketError.message
        );
      }
    }

    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // On conserve l'erreur initiale.
    }

    throw error;
  } finally {
    client.release();
  }
}

// --------------------------------------------------
// Identification d'un véhicule
// POST /api/simulation/identify
// --------------------------------------------------

export async function identifyVehicle(body) {
  const method = body.method;

  if (!["plate", "card", "qr"].includes(method)) {
    throw serviceError("Méthode invalide. Utilise plate, card ou qr.");
  }

  if (method === "plate") {
    if (
      typeof body.plate_number !== "string" ||
      !body.plate_number.trim()
    ) {
      throw serviceError("La plaque d'immatriculation est obligatoire.");
    }

    const vehicle = await simulationRepository.findActiveVehicleByPlate(
      body.plate_number.trim()
    );

    if (!vehicle) {
      return {
        identified: false,
        reason: "vehicle_not_found",
        message: "Aucun véhicule actif ne correspond à cette plaque.",
      };
    }

    return {
      identified: true,
      identification_method: "plate",
      vehicle,
    };
  }

  if (
    typeof body.credential_value !== "string" ||
    !body.credential_value.trim()
  ) {
    throw serviceError("La valeur de l'identifiant est obligatoire.");
  }

  const hash = hashCredential(body.credential_value.trim());
  const credential = await credentialRepository.findActiveByHash(hash);

  if (!credential || credential.credential_type !== method) {
    return {
      identified: false,
      reason: "credential_invalid",
      message: "Identifiant inconnu, désactivé ou expiré.",
    };
  }

  if (credential.vehicle_id) {
    const vehicle = await simulationRepository.findActiveVehicleById(
      credential.vehicle_id
    );

    if (!vehicle) {
      return {
        identified: false,
        reason: "vehicle_unavailable",
        message: "Le véhicule associé à cet identifiant est indisponible.",
      };
    }

    return {
      identified: true,
      identification_method: method,
      vehicle,
    };
  }

  if (credential.user_id) {
    const vehicles = await simulationRepository.findActiveVehiclesByUser(
      credential.user_id
    );

    if (vehicles.length === 0) {
      return {
        identified: false,
        reason: "no_associated_vehicle",
        message: "Aucun véhicule actif n'est associé à cet utilisateur.",
      };
    }

    if (vehicles.length > 1) {
      return {
        identified: false,
        selection_required: true,
        identification_method: method,
        user: {
          user_id: credential.user_id,
          full_name: credential.full_name,
        },
        vehicles,
        message:
          "Plusieurs véhicules sont associés à cet utilisateur. Un choix est nécessaire.",
      };
    }

    return {
      identified: true,
      identification_method: method,
      user: {
        user_id: credential.user_id,
        full_name: credential.full_name,
      },
      vehicle: vehicles[0],
    };
  }

  return {
    identified: false,
    reason: "credential_target_invalid",
    message: "La cible de cet identifiant est invalide.",
  };
}

// --------------------------------------------------
// Évaluation d'une demande d'accès
// POST /api/simulation/evaluate
// --------------------------------------------------

export async function evaluateAccess(body) {
  const { direction } = body;
  validateDirection(direction);

  if (!isPositiveInteger(body.vehicle_id)) {
    throw serviceError("Identifiant du véhicule invalide.");
  }

  const vehicleId = String(body.vehicle_id);

  const barrier = await simulationRepository.findBarrierByDirection(
    direction
  );

  if (!barrier || !barrier.is_enabled) {
    return {
      allowed: false,
      direction,
      reason_code: "barrier_disabled",
      message: "La barrière correspondante est indisponible.",
    };
  }

  if (barrier.state !== "closed") {
    return {
      allowed: false,
      direction,
      reason_code:
        barrier.state === "obstructed"
          ? "barrier_obstructed"
          : "barrier_not_ready",
      message: "La barrière n'est pas prête à fonctionner.",
      barrier,
    };
  }

  if (direction === "exit") {
    const session = await simulationRepository.findActiveSessionForVehicle(
      vehicleId
    );

    if (!session) {
      return {
        allowed: false,
        direction,
        reason_code: "vehicle_not_inside",
        message: "Aucune session active pour ce véhicule.",
      };
    }

    return {
      allowed: true,
      direction,
      reason_code: "active_session",
      message: "Sortie autorisée : session active.",
      barrier,
      session,
    };
  }

  const vehicle = await simulationRepository.findActiveVehicleById(
    vehicleId
  );

  if (!vehicle) {
    return {
      allowed: false,
      direction,
      reason_code: "vehicle_not_found",
      message: "Véhicule introuvable ou désactivé.",
    };
  }

  const activeSession =
    await simulationRepository.findActiveSessionForVehicle(vehicleId);

  if (activeSession) {
    return {
      allowed: false,
      direction,
      reason_code: "vehicle_already_inside",
      message: "Ce véhicule possède déjà une session active sur le campus.",
      session: activeSession,
    };
  }

  const isTaxi = normalizeCategory(vehicle.category_name) === "taxi";
  let usageType = null;

  if (isTaxi) {
    usageType = body.usage_type;

    if (!["dropoff", "parking"].includes(usageType)) {
      throw serviceError(
        "Pour un taxi, précise usage_type : dropoff ou parking."
      );
    }
  }

  const permission = await simulationRepository.findValidPermission(
    vehicleId,
    usageType
  );

  if (!permission) {
    return {
      allowed: false,
      direction,
      reason_code: "permission_not_found",
      message: "Aucune autorisation valide pour ce véhicule.",
      vehicle,
    };
  }

  let allowedMinutes =
    permission.max_presence_minutes === null
      ? null
      : Number(permission.max_presence_minutes);

  if (isTaxi && allowedMinutes === null) {
    allowedMinutes = usageType === "dropoff" ? 15 : 120;
  }

  return {
    allowed: true,
    direction,
    reason_code: "valid_permission",
    message: "Entrée autorisée.",
    barrier,
    vehicle,
    permission,
    allowed_minutes_snapshot: allowedMinutes,
    priority:
      normalizeCategory(vehicle.category_name) === "vehicule d'urgence",
  };
}

// --------------------------------------------------
// Ouverture d'une barrière après autorisation
// POST /api/simulation/open-barrier
// --------------------------------------------------

export async function openBarrier(body) {
  const {
    direction,
    vehicle_id,
    usage_type = null,
    operator_user_id = null,
    ocr_candidate = null,
    ocr_confirmed = false,
    confirmed_plate_number = null,
  } = body;

  validateDirection(direction);

  if (!isPositiveInteger(vehicle_id)) {
    throw serviceError("Identifiant du véhicule invalide.");
  }

  validateOperator(operator_user_id);

  const hasOCR = ocr_candidate !== null;

  if (hasOCR) {
    if (
      typeof ocr_candidate !== "string" ||
      !ocr_candidate.trim() ||
      ocr_candidate.length > 30
    ) {
      throw serviceError("Résultat OCR invalide.");
    }

    if (ocr_confirmed !== true) {
      throw serviceError(
        "La plaque doit être confirmée manuellement par l'agent."
      );
    }

    if (
      typeof confirmed_plate_number !== "string" ||
      !confirmed_plate_number.trim()
    ) {
      throw serviceError(
        "La plaque confirmée manuellement est obligatoire."
      );
    }
  } else if (
    ocr_confirmed !== false ||
    confirmed_plate_number !== null
  ) {
    throw serviceError("Informations OCR incohérentes.");
  }

  if (
    usage_type !== null &&
    !["dropoff", "parking", "both"].includes(usage_type)
  ) {
    throw serviceError("Type d'utilisation invalide.");
  }

  return withTransaction(async (client) => {
    const barrier = await simulationRepository.findBarrierForUpdate(
      client,
      direction
    );

    if (!barrier) {
      throw serviceError("Barrière introuvable.", 404);
    }

    // Vérification du véhicule actuellement appelé dans la file.
    const calledQueueResult = await client.query(
      `SELECT queue_id, vehicle_id, usage_type
       FROM access_queue
       WHERE barrier_id = $1
         AND direction = $2
         AND status = 'called'
       FOR UPDATE`,
      [barrier.barrier_id, direction]
    );

    const calledQueueEntry = calledQueueResult.rows[0] ?? null;

    if (calledQueueEntry) {
      if (String(calledQueueEntry.vehicle_id) !== String(vehicle_id)) {
        throw serviceError(
          "Un autre véhicule est actuellement appelé dans la file.",
          409
        );
      }
    } else {
      const waitingQueueResult = await client.query(
        `SELECT queue_id
         FROM access_queue
         WHERE barrier_id = $1
           AND direction = $2
           AND status = 'waiting'
         LIMIT 1`,
        [barrier.barrier_id, direction]
      );

      if (waitingQueueResult.rows.length > 0) {
        throw serviceError(
          "Appelez d'abord le prochain véhicule de la file d'attente.",
          409
        );
      }
    }

    // Le type d'utilisation enregistré dans la file fait autorité.
    const effectiveUsageType = calledQueueEntry
      ? calledQueueEntry.usage_type
      : usage_type;

    const vehicle =
      direction === "entry"
        ? await simulationRepository.findActiveVehicleByIdForUpdate(
            client,
            vehicle_id
          )
        : await simulationRepository.findVehicleByIdForUpdate(
            client,
            vehicle_id
          );

    if (!vehicle) {
      throw serviceError("Véhicule introuvable.", 404);
    }

    if (
      hasOCR &&
      normalizePlateValue(confirmed_plate_number) !==
        normalizePlateValue(vehicle.plate_number)
    ) {
      throw serviceError(
        "La plaque confirmée ne correspond pas au véhicule sélectionné.",
        409
      );
    }

    let allowed = true;
    let reasonCode = "access_authorized";
    let permission = null;
    let activeSession = null;
    let allowedMinutesSnapshot = null;

    if (!barrier.is_enabled) {
      allowed = false;
      reasonCode = "barrier_disabled";
    } else if (barrier.state !== "closed") {
      allowed = false;
      reasonCode =
        barrier.state === "obstructed"
          ? "barrier_obstructed"
          : "barrier_not_ready";
    } else {
      activeSession =
        await simulationRepository.findActiveSessionForUpdate(
          client,
          vehicle_id
        );

      if (direction === "entry") {
        if (activeSession) {
          allowed = false;
          reasonCode = "vehicle_already_inside";
        } else {
          const isTaxi = normalizeCategory(vehicle.category_name) === "taxi";

          if (
            isTaxi &&
            !["dropoff", "parking"].includes(effectiveUsageType)
          ) {
            allowed = false;
            reasonCode = "taxi_usage_type_required";
          } else {
            permission =
              await simulationRepository.findValidPermissionForUpdate(
                client,
                vehicle_id,
                effectiveUsageType
              );

            if (!permission) {
              allowed = false;
              reasonCode = "no_valid_permission";
            } else {
              allowedMinutesSnapshot =
                permission.max_presence_minutes === null
                  ? null
                  : Number(permission.max_presence_minutes);

              if (isTaxi && allowedMinutesSnapshot === null) {
                allowedMinutesSnapshot =
                  effectiveUsageType === "dropoff" ? 15 : 120;
              }
            }
          }
        }
      } else if (!activeSession) {
        allowed = false;
        reasonCode = "vehicle_not_inside";
      }
    }

    const accessLog = await simulationRepository.insertAccessLog(client, {
      vehicleId: vehicle.vehicle_id,
      barrierId: barrier.barrier_id,
      direction,
      decision: allowed ? "allowed" : "denied",
      reasonCode,
      operatorUserId: operator_user_id,
      permissionId: permission?.permission_id ?? null,
      ocrCandidate: hasOCR ? ocr_candidate.trim().toUpperCase() : null,
      ocrConfirmed: hasOCR ? true : null,
      allowedMinutesSnapshot,
    });

    if (!allowed) {
      await simulationRepository.insertSimulationEvent(client, {
        barrierId: barrier.barrier_id,
        eventType: "access_denied",
        eventData: {
          vehicle_id: vehicle.vehicle_id,
          direction,
          reason_code: reasonCode,
          access_log_id: accessLog.access_log_id,
        },
        actorUserId: operator_user_id,
      });

      return {
        allowed: false,
        reason_code: reasonCode,
        access_log_id: accessLog.access_log_id,
        barrier,
        vehicle,
      };
    }

    await simulationRepository.updateBarrierState(
      client,
      barrier.barrier_id,
      "opening"
    );

    await simulationRepository.insertSimulationEvent(client, {
      barrierId: barrier.barrier_id,
      eventType: "barrier_opening",
      eventData: { vehicle_id: vehicle.vehicle_id, direction },
      actorUserId: operator_user_id,
    });

    const openedBarrier = await simulationRepository.updateBarrierState(
      client,
      barrier.barrier_id,
      "open"
    );

    await simulationRepository.insertSimulationEvent(client, {
      barrierId: barrier.barrier_id,
      eventType: "barrier_opened",
      eventData: {
        vehicle_id: vehicle.vehicle_id,
        direction,
        access_log_id: accessLog.access_log_id,
      },
      actorUserId: operator_user_id,
    });

    return {
      allowed: true,
      reason_code: reasonCode,
      access_log_id: accessLog.access_log_id,
      barrier: openedBarrier,
      vehicle,
      permission,
      active_session: activeSession,
      allowed_minutes_snapshot: allowedMinutesSnapshot,
      priority:
        normalizeCategory(vehicle.category_name) === "vehicule d'urgence",
    };
  });
}

// --------------------------------------------------
// Confirmation du passage
// POST /api/simulation/confirm-passage
// --------------------------------------------------

export async function confirmPassage(body) {
  const {
    direction,
    vehicle_id,
    access_log_id,
    sensor_confirmed,
    obstacle_present = false,
    operator_user_id = null,
  } = body;

  validateDirection(direction);

  if (
    !isPositiveInteger(vehicle_id) ||
    !isPositiveInteger(access_log_id)
  ) {
    throw serviceError(
      "Identifiant du véhicule ou du journal invalide."
    );
  }

  if (sensor_confirmed !== true) {
    throw serviceError(
      "Le capteur doit confirmer explicitement le passage."
    );
  }

  if (typeof obstacle_present !== "boolean") {
    throw serviceError(
      "La valeur obstacle_present doit être true ou false."
    );
  }

  validateOperator(operator_user_id);

  return withTransaction(async (client) => {
    const barrier = await simulationRepository.findBarrierForUpdate(
      client,
      direction
    );

    if (!barrier) {
      throw serviceError("Barrière introuvable.", 404);
    }

    if (barrier.state !== "open") {
      throw serviceError(
        "La barrière doit être ouverte pour confirmer le passage.",
        409
      );
    }

    const accessLog =
      await simulationRepository.findAllowedAccessLogForPassageForUpdate(
        client,
        {
          accessLogId: access_log_id,
          vehicleId: vehicle_id,
          barrierId: barrier.barrier_id,
          direction,
        }
      );

    if (!accessLog) {
      throw serviceError(
        "Le journal d'accès ne correspond pas à ce passage ou a déjà été confirmé.",
        409
      );
    }

    const vehicle =
      direction === "entry"
        ? await simulationRepository.findActiveVehicleByIdForUpdate(
            client,
            vehicle_id
          )
        : await simulationRepository.findVehicleByIdForUpdate(
            client,
            vehicle_id
          );

    if (!vehicle) {
      throw serviceError("Véhicule introuvable.", 404);
    }

    if (direction === "entry" && !vehicle.is_active) {
      throw serviceError("Un véhicule désactivé ne peut pas entrer.", 403);
    }

    let session;

    if (direction === "entry") {
      const existingSession =
        await simulationRepository.findActiveSessionForUpdate(
          client,
          vehicle_id
        );

      if (existingSession) {
        throw serviceError(
          "Une session active existe déjà pour ce véhicule.",
          409
        );
      }

      const confirmation =
        await simulationRepository.markAccessLogPassageConfirmed(
          client,
          access_log_id
        );

      if (!confirmation) {
        throw serviceError("Ce passage a déjà été confirmé.", 409);
      }

      const allowedMinutes =
        accessLog.allowed_minutes_snapshot === null
          ? null
          : Number(accessLog.allowed_minutes_snapshot);

      session = await simulationRepository.insertCampusSession(client, {
        vehicleId: vehicle_id,
        entryLogId: access_log_id,
        allowedMinutesSnapshot: allowedMinutes,
      });

      await simulationRepository.insertSimulationEvent(client, {
        barrierId: barrier.barrier_id,
        eventType: "vehicle_entered",
        eventData: {
          vehicle_id: vehicle.vehicle_id,
          session_id: session.session_id,
          access_log_id,
        },
        actorUserId: operator_user_id,
      });
    } else {
      const activeSession =
        await simulationRepository.findActiveSessionForUpdate(
          client,
          vehicle_id
        );

      if (!activeSession) {
        throw serviceError(
          "Aucune session active à clôturer pour ce véhicule.",
          409
        );
      }

      const confirmation =
        await simulationRepository.markAccessLogPassageConfirmed(
          client,
          access_log_id
        );

      if (!confirmation) {
        throw serviceError("Ce passage a déjà été confirmé.", 409);
      }

      session = await simulationRepository.completeCampusSession(client, {
        sessionId: activeSession.session_id,
        exitLogId: access_log_id,
      });

      if (!session) {
        throw serviceError(
          "Impossible de clôturer la session du véhicule.",
          409
        );
      }

      await simulationRepository.insertSimulationEvent(client, {
        barrierId: barrier.barrier_id,
        eventType: "vehicle_exited",
        eventData: {
          vehicle_id: vehicle.vehicle_id,
          session_id: session.session_id,
          access_log_id,
        },
        actorUserId: operator_user_id,
      });

      // Résolution de l'alerte de dépassement.
      if (
        activeSession.overstay_alerted_at &&
        !activeSession.overstay_resolved_at
      ) {
        await client.query(
          `UPDATE campus_sessions
           SET overstay_resolved_at = NOW()
           WHERE session_id = $1
             AND overstay_alerted_at IS NOT NULL
             AND overstay_resolved_at IS NULL`,
          [activeSession.session_id]
        );

        await simulationRepository.insertSimulationEvent(client, {
          barrierId: barrier.barrier_id,
          eventType: "overstay_resolved",
          eventData: {
            vehicle_id: vehicle.vehicle_id,
            session_id: activeSession.session_id,
            access_log_id,
          },
          actorUserId: operator_user_id,
        });
      }
    }

    client.unigateSocketEvents.push({
      event_type: "passage_confirmed",
      event_id: null,
      barrier_id: barrier.barrier_id,
      event_data: {
        direction,
        vehicle_id: vehicle.vehicle_id,
        session_id: session.session_id,
        access_log_id,
        obstacle_present,
      },
      occurred_at: new Date().toISOString(),
    });

    await simulationRepository.updateBarrierState(
      client,
      barrier.barrier_id,
      "closing"
    );

    // Marquer le véhicule appelé comme ayant terminé son passage.
    const queuePassResult = await client.query(
      `UPDATE access_queue
       SET status = 'passed',
           completed_at = NOW()
       WHERE barrier_id = $1
         AND vehicle_id = $2
         AND direction = $3
         AND status = 'called'
       RETURNING queue_id`,
      [barrier.barrier_id, vehicle_id, direction]
    );

    await simulationRepository.insertSimulationEvent(client, {
      barrierId: barrier.barrier_id,
      eventType: "barrier_closing",
      eventData: {
        vehicle_id: vehicle.vehicle_id,
        direction,
        obstacle_present,
      },
      actorUserId: operator_user_id,
    });

    let finalBarrier;

    if (obstacle_present) {
      finalBarrier = await simulationRepository.updateBarrierState(
        client,
        barrier.barrier_id,
        "obstructed"
      );

      await simulationRepository.insertSimulationEvent(client, {
        barrierId: barrier.barrier_id,
        eventType: "barrier_obstructed",
        eventData: {
          vehicle_id: vehicle.vehicle_id,
          direction,
        },
        actorUserId: operator_user_id,
      });
    } else {
      finalBarrier = await simulationRepository.updateBarrierState(
        client,
        barrier.barrier_id,
        "closed"
      );

      await simulationRepository.insertSimulationEvent(client, {
        barrierId: barrier.barrier_id,
        eventType: "barrier_closed",
        eventData: {
          vehicle_id: vehicle.vehicle_id,
          direction,
        },
        actorUserId: operator_user_id,
      });
    }

    // Appel automatique du prochain véhicule si la barrière est fermée.
    let nextQueueEntry = null;

    if (!obstacle_present) {
      const nextQueueResult = await client.query(
        `WITH next_entry AS (
           SELECT queue_id
           FROM access_queue
           WHERE barrier_id = $1
             AND direction = $2
             AND status = 'waiting'
           ORDER BY is_priority DESC, requested_at ASC, queue_id ASC
           LIMIT 1
           FOR UPDATE SKIP LOCKED
         )
         UPDATE access_queue AS queue
         SET status = 'called',
             called_at = NOW()
         FROM next_entry
         WHERE queue.queue_id = next_entry.queue_id
         RETURNING queue.queue_id, queue.vehicle_id, queue.direction,
                   queue.is_priority, queue.usage_type, queue.called_at`,
        [barrier.barrier_id, direction]
      );

      nextQueueEntry = nextQueueResult.rows[0] ?? null;

      if (nextQueueEntry) {
        client.unigateSocketEvents.push({
          event_type: "queue_updated",
          event_id: null,
          barrier_id: barrier.barrier_id,
          event_data: {
            action: "vehicle_called",
            ...nextQueueEntry,
          },
          occurred_at: nextQueueEntry.called_at,
          queue_entry: nextQueueEntry,
        });
      }
    }

    if (queuePassResult.rows.length > 0) {
      client.unigateSocketEvents.push({
        event_type: "queue_updated",
        event_id: null,
        barrier_id: barrier.barrier_id,
        event_data: {
          action: "vehicle_passed",
          queue_id: queuePassResult.rows[0].queue_id,
        },
        occurred_at: new Date().toISOString(),
      });
    }

    return {
      success: true,
      passage_confirmed: true,
      direction,
      vehicle,
      session,
      barrier: finalBarrier,
      obstacle_present,
      queue_entry_completed: queuePassResult.rows.length > 0,
      next_queue_entry: nextQueueEntry,
    };
  });
}

// --------------------------------------------------
// Ouverture manuelle
// POST /api/simulation/manual-open
// --------------------------------------------------

export async function manualOpenBarrier(body) {
  const {
    direction,
    operator_user_id = null,
    reason,
  } = body;

  validateDirection(direction);
  validateOperator(operator_user_id);

  if (typeof reason !== "string" || !reason.trim()) {
    throw serviceError(
      "Une raison est obligatoire pour l'ouverture manuelle."
    );
  }

  return withTransaction(async (client) => {
    const barrier = await simulationRepository.findBarrierForUpdate(
      client,
      direction
    );

    if (!barrier) {
      throw serviceError("Barrière introuvable.", 404);
    }

    if (!barrier.is_enabled) {
      throw serviceError("Cette barrière est désactivée.", 409);
    }

    if (barrier.state !== "closed") {
      throw serviceError(
        "L'ouverture manuelle est possible uniquement lorsque la barrière est fermée.",
        409
      );
    }

    await simulationRepository.updateBarrierState(
      client,
      barrier.barrier_id,
      "opening"
    );

    const openedBarrier = await simulationRepository.updateBarrierState(
      client,
      barrier.barrier_id,
      "open"
    );

    await simulationRepository.insertSimulationEvent(client, {
      barrierId: barrier.barrier_id,
      eventType: "manual_barrier_opened",
      eventData: {
        direction,
        reason: reason.trim(),
      },
      actorUserId: operator_user_id,
    });

    return {
      success: true,
      message: "Ouverture manuelle effectuée.",
      barrier: openedBarrier,
    };
  });
}

// --------------------------------------------------
// Fermeture manuelle
// POST /api/simulation/manual-close
// --------------------------------------------------

export async function manualCloseBarrier(body) {
  const {
    direction,
    operator_user_id = null,
    obstacle_present = false,
    reason,
  } = body;

  validateDirection(direction);
  validateOperator(operator_user_id);

  if (typeof obstacle_present !== "boolean") {
    throw serviceError(
      "La valeur obstacle_present doit être true ou false."
    );
  }

  if (typeof reason !== "string" || !reason.trim()) {
    throw serviceError(
      "Une raison est obligatoire pour la fermeture manuelle."
    );
  }

  return withTransaction(async (client) => {
    const barrier = await simulationRepository.findBarrierForUpdate(
      client,
      direction
    );

    if (!barrier) {
      throw serviceError("Barrière introuvable.", 404);
    }

    if (barrier.state !== "open") {
      throw serviceError(
        "La fermeture manuelle est possible uniquement lorsque la barrière est ouverte.",
        409
      );
    }

    await simulationRepository.updateBarrierState(
      client,
      barrier.barrier_id,
      "closing"
    );

    const finalState = obstacle_present ? "obstructed" : "closed";

    const updatedBarrier = await simulationRepository.updateBarrierState(
      client,
      barrier.barrier_id,
      finalState
    );

    await simulationRepository.insertSimulationEvent(client, {
      barrierId: barrier.barrier_id,
      eventType: obstacle_present
        ? "manual_barrier_obstructed"
        : "manual_barrier_closed",
      eventData: {
        direction,
        reason: reason.trim(),
        obstacle_present,
      },
      actorUserId: operator_user_id,
    });

    return {
      success: true,
      message: obstacle_present
        ? "Fermeture interrompue : obstacle détecté."
        : "Fermeture manuelle effectuée.",
      barrier: updatedBarrier,
      obstacle_present,
    };
  });
}

// --------------------------------------------------
// Réinitialisation après obstacle
// POST /api/simulation/clear-obstruction
// --------------------------------------------------

export async function clearBarrierObstruction(body) {
  const {
    direction,
    operator_user_id = null,
    obstacle_present,
    reason = "Obstacle retiré",
  } = body;

  validateDirection(direction);
  validateOperator(operator_user_id);

  if (obstacle_present !== false) {
    throw serviceError(
      "La réinitialisation est impossible tant que l'obstacle est détecté."
    );
  }

  return withTransaction(async (client) => {
    const barrier = await simulationRepository.findBarrierForUpdate(
      client,
      direction
    );

    if (!barrier) {
      throw serviceError("Barrière introuvable.", 404);
    }

    if (barrier.state !== "obstructed") {
      throw serviceError(
        "Cette barrière n'est pas dans l'état obstructed.",
        409
      );
    }

    await simulationRepository.updateBarrierState(
      client,
      barrier.barrier_id,
      "closing"
    );

    const updatedBarrier = await simulationRepository.updateBarrierState(
      client,
      barrier.barrier_id,
      "closed"
    );

    await simulationRepository.insertSimulationEvent(client, {
      barrierId: barrier.barrier_id,
      eventType: "barrier_obstruction_cleared",
      eventData: {
        direction,
        reason:
          typeof reason === "string" && reason.trim()
            ? reason.trim()
            : "Obstacle retiré",
      },
      actorUserId: operator_user_id,
    });

    return {
      success: true,
      message: "Obstacle réinitialisé. La barrière est maintenant fermée.",
      barrier: updatedBarrier,
    };
  });
}
