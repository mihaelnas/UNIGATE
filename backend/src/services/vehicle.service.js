import { validatePagination } from "../utils/pagination.js";

import * as repository from "../repositories/vehicle.repository.js";
import {
  validateCreateVehicle,
  validateUpdateVehicle
} from "../validators/vehicle.validator.js";

const createError = (message, statusCode) =>
  Object.assign(new Error(message), { statusCode });

const BIGINT_MAX = 9223372036854775807n;

function validateId(id) {
  const value = String(id);

  if (!/^[1-9]\d*$/.test(value)) {
    throw createError("Identifiant de véhicule invalide.", 400);
  }

  if (BigInt(value) > BIGINT_MAX) {
    throw createError("Identifiant de véhicule trop grand.", 400);
  }

  return value;
}

export async function getVehicles(query) {
  const { limit, offset } = validatePagination(query);

  return repository.findAll({
    includeInactive: query.includeInactive === "true",
    limit,
    offset
  });
}

export async function getVehicle(id) {
  validateId(id);

  const vehicle = await repository.findById(id);

  if (!vehicle) {
    throw createError("Véhicule introuvable.", 404);
  }

  return vehicle;
}

export async function createVehicle(body) {
  const data = validateCreateVehicle(body);

  return repository.create(data);
}

export async function updateVehicle(id, body) {
  validateId(id);

  const data = validateUpdateVehicle(body);
  const vehicle = await repository.update(id, data);

  if (!vehicle) {
    throw createError(
      "Véhicule introuvable ou déjà désactivé.",
      404
    );
  }

  return vehicle;
}

export async function deactivateVehicle(id) {
  validateId(id);

  const deactivated = await repository.deactivate(id);

  if (!deactivated) {
    throw createError(
      "Véhicule introuvable ou déjà désactivé.",
      404
    );
  }

  return { message: "Véhicule désactivé avec succès." };
}
