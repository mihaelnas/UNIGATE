import { validatePagination } from "../utils/pagination.js";

import * as repository from "../repositories/userVehicle.repository.js";

import {
  validateCreateAssociation,
  validateUpdateAssociation,
  validateId
} from "../validators/userVehicle.validator.js";

function createError(message, statusCode) {
  return Object.assign(new Error(message), { statusCode });
}

export async function getAssociations(query) {
  const userId = query.user_id
    ? validateId(query.user_id, "user_id")
    : null;

  const vehicleId = query.vehicle_id
    ? validateId(query.vehicle_id, "vehicle_id")
    : null;

  const { limit, offset } = validatePagination(query);

  return repository.findAll({
    userId,
    vehicleId,
    limit,
    offset
  });
}

export async function getAssociation(id) {
  validateId(id, "Identifiant");

  const association = await repository.findById(id);

  if (!association) {
    throw createError("Association introuvable.", 404);
  }

  return association;
}

export async function createAssociation(body) {
  const data = validateCreateAssociation(body);

  const association = await repository.create(data);

  if (!association) {
    throw createError(
      "Utilisateur ou véhicule introuvable ou désactivé.",
      400
    );
  }

  return association;
}

export async function updateAssociation(id, body) {
  validateId(id, "Identifiant");

  const current = await repository.findById(id);

  if (!current) {
    throw createError("Association introuvable.", 404);
  }

  const data = validateUpdateAssociation(body, current);
  const association = await repository.update(id, data);

  if (!association) {
    throw createError("Association introuvable.", 404);
  }

  return association;
}
