import { validatePagination } from "../utils/pagination.js";
import * as repository from "../repositories/user.repository.js";

import {
  validateCreateUser,
  validateUpdateUser,
} from "../validators/user.validator.js";

const BIGINT_MAX = 9223372036854775807n;

function createError(message, statusCode) {
  return Object.assign(new Error(message), { statusCode });
}

function validateId(id) {
  const value = String(id);

  if (!/^[1-9]\d*$/.test(value)) {
    throw createError("Identifiant utilisateur invalide.", 400);
  }

  if (BigInt(value) > BIGINT_MAX) {
    throw createError("Identifiant utilisateur trop grand.", 400);
  }

  return value;
}

export async function getUsers(query) {
  const { limit, offset } = validatePagination(query);

  return repository.findAll({
    includeInactive: query.includeInactive === "true",
    limit,
    offset,
  });
}

export async function getUser(id) {
  const userId = validateId(id);
  const user = await repository.findById(userId);

  if (!user) {
    throw createError("Utilisateur introuvable.", 404);
  }

  return user;
}

export async function createUser(body) {
  const data = validateCreateUser(body);
  return repository.create(data);
}

export async function updateUser(id, body) {
  const userId = validateId(id);
  const data = validateUpdateUser(body);
  const user = await repository.update(userId, data);

  if (!user) {
    throw createError("Utilisateur introuvable ou désactivé.", 404);
  }

  return user;
}

export async function deactivateUser(id) {
  const userId = validateId(id);
  const success = await repository.deactivate(userId);

  if (!success) {
    throw createError(
      "Utilisateur introuvable ou déjà désactivé.",
      404
    );
  }

  return { message: "Utilisateur désactivé avec succès." };
}