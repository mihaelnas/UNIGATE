import * as repository from "../repositories/barrier.repository.js";
import { emitSimulationUpdate } from "../sockets/socketEvents.js";

const BIGINT_MAX = 9223372036854775807n;

function validateId(value) {
  const id = String(value);

  if (!/^[1-9]\d*$/.test(id) || BigInt(id) > BIGINT_MAX) {
    throw Object.assign(
      new Error("Identifiant de barrière invalide."),
      { statusCode: 400 }
    );
  }

  return id;
}

export async function listBarriers() {
  return repository.listBarriers();
}

export async function changeBarrierStatus(barrierId, isEnabled, actorUserId) {
  const id = validateId(barrierId);

  if (typeof isEnabled !== "boolean") {
    throw Object.assign(
      new Error("is_enabled doit être un booléen."),
      { statusCode: 400 }
    );
  }

  const barrier = await repository.updateBarrierEnabled(
    id,
    isEnabled,
    actorUserId
  );

  emitSimulationUpdate("barrier:updated", {
    barrier,
    action: "configuration_updated",
  });

  return barrier;
}