import { validatePagination } from "../utils/pagination.js";

import * as repository from "../repositories/permission.repository.js";

import {
  validateId,
  validateCreatePermission,
  validateUpdatePermission,
} from "../validators/permission.validator.js";

const VALID_STATUSES = [
  "pending",
  "active",
  "expired",
  "revoked",
  "rejected",
];

const VALID_TYPES = ["permanent", "temporary"];

export async function getPermissions(query) {
  const { limit, offset } = validatePagination(query);

  const vehicleId = query.vehicle_id
    ? validateId(query.vehicle_id)
    : null;

  if (query.status && !VALID_STATUSES.includes(query.status)) {
    throw Object.assign(new Error("Statut invalide."), {
      statusCode: 400,
    });
  }

  if (query.permission_type && !VALID_TYPES.includes(query.permission_type)) {
    throw Object.assign(new Error("Type d'autorisation invalide."), {
      statusCode: 400,
    });
  }

  return repository.findAll({
    limit,
    offset,
    vehicleId,
    status: query.status || null,
    permissionType: query.permission_type || null,
  });
}

export async function getPermission(id) {
  const permissionId = validateId(id);
  const permission = await repository.findById(permissionId);

  if (!permission) {
    throw Object.assign(new Error("Autorisation introuvable."), {
      statusCode: 404,
    });
  }

  return permission;
}

export async function createPermission(body) {
  const data = validateCreatePermission(body);

  const vehicle = await repository.findVehicle(data.vehicle_id);

  if (!vehicle || !vehicle.is_active) {
    throw Object.assign(
      new Error("Véhicule introuvable ou désactivé."),
      { statusCode: 400 }
    );
  }

  if (vehicle.category_name.toLowerCase() === "taxi" && !data.usage_type) {
    throw Object.assign(
      new Error("Le type d'utilisation est obligatoire pour un taxi."),
      { statusCode: 400 }
    );
  }

  const permission = await repository.create(data);

  if (!permission) {
    throw Object.assign(
      new Error("Impossible de créer l'autorisation. Vérifie le véhicule et l'utilisateur créateur."),
      { statusCode: 400 }
    );
  }

  return permission;
}

export async function updatePermission(id, body) {
  const permissionId = validateId(id);
  const current = await repository.findById(permissionId);

  if (!current) {
    throw Object.assign(new Error("Autorisation introuvable."), {
      statusCode: 404,
    });
  }

  const updates = validateUpdatePermission(body, current);

  const effectiveUsage = "usage_type" in updates
    ? updates.usage_type
    : current.usage_type;

  if (
    current.category_name.toLowerCase() === "taxi" &&
    !effectiveUsage
  ) {
    throw Object.assign(
      new Error("Le type d'utilisation est obligatoire pour un taxi."),
      { statusCode: 400 }
    );
  }

  return repository.update(permissionId, updates);
}
