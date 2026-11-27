
import { emitSimulationUpdate } from "../sockets/socketEvents.js";

import {
  detectAndRecordOverstays,
} from "../repositories/overstay.repository.js";

const DEFAULT_INTERVAL_MS = 30000;
const BATCH_SIZE = 100;

let schedulerTimer = null;
let currentCheck = null;

async function checkOverstays() {
  try {
    const alerts = await detectAndRecordOverstays(BATCH_SIZE);

    for (const alert of alerts) {
      try {
        emitSimulationUpdate("overstay:detected", alert);
      } catch (error) {
        console.error(
          "[OVERSTAY] Erreur notification Socket.IO :",
          error.message
        );
      }

      console.log(
        `[OVERSTAY] Dépassement détecté : ` +
        `véhicule ${alert.plate_number}, ` +
        `session ${alert.session_id}, ` +
        `${alert.allowed_minutes_snapshot} minutes autorisées.`
      );
    }
  } catch (error) {
    console.error(
      "[OVERSTAY] Erreur pendant la vérification :",
      error.message
    );
  }
}

function runOverstayCheck() {
  if (currentCheck) {
    return currentCheck;
  }

  currentCheck = checkOverstays().finally(() => {
    currentCheck = null;
  });

  return currentCheck;
}

export function startOverstayScheduler() {
  if (schedulerTimer) return;

  const configuredInterval = process.env.OVERSTAY_CHECK_INTERVAL_MS;

  const intervalMs =
    configuredInterval === undefined
      ? DEFAULT_INTERVAL_MS
      : Number(configuredInterval);

  if (
    !Number.isSafeInteger(intervalMs) ||
    intervalMs < 5000 ||
    intervalMs > 3600000
  ) {
    throw new Error(
      "OVERSTAY_CHECK_INTERVAL_MS doit être compris entre 5000 et 3600000."
    );
  }

  console.log(
    `[OVERSTAY] Surveillance automatique activée : ` +
    `vérification toutes les ${intervalMs / 1000} secondes.`
  );

  void runOverstayCheck();

  schedulerTimer = setInterval(() => {
    void runOverstayCheck();
  }, intervalMs);
}

export async function stopOverstayScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }

  if (currentCheck) {
    await currentCheck;
  }

  console.log("[OVERSTAY] Surveillance automatique arrêtée.");
}
