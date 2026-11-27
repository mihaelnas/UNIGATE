import { validatePagination } from "../utils/pagination.js";

import { hashCredential } from "../utils/credentialHash.js";

import * as repository from "../repositories/credential.repository.js";

import {
  validateId,
  validateCreateCredential,
  validateUpdateCredential,
} from "../validators/credential.validator.js";

function credentialError(message, statusCode) {
  return Object.assign(new Error(message), { statusCode });
}

export async function getCredentials(query) {
  const { limit, offset } = validatePagination(query);

  let userId = null;
  let vehicleId = null;

  if (query.user_id) userId = validateId(query.user_id);
  if (query.vehicle_id) vehicleId = validateId(query.vehicle_id);

  if (query.type && !["card", "qr"].includes(query.type)) {
    throw credentialError("Type d'identifiant invalide.", 400);
  }

  return repository.findAll({
    limit,
    offset,
    type: query.type || null,
    userId,
    vehicleId,
  });
}

export async function getCredential(id) {
  const credentialId = validateId(id);
  const credential = await repository.findById(credentialId);

  if (!credential) {
    throw credentialError("Identifiant introuvable.", 404);
  }

  return credential;
}

export async function createCredential(body) {
  const data = validateCreateCredential(body);

  data.credential_value_hash = hashCredential(data.credential_value);
  delete data.credential_value;

  const credential = await repository.create(data);

  if (!credential) {
    throw credentialError(
      "Utilisateur ou véhicule introuvable ou désactivé.",
      400
    );
  }

  return credential;
}

export async function updateCredential(id, body) {
  const credentialId = validateId(id);
  const updates = validateUpdateCredential(body);

  const current = await repository.findById(credentialId);

  if (!current) {
    throw credentialError("Identifiant introuvable.", 404);
  }

  const effectiveExpiration =
    "expires_at" in updates
      ? updates.expires_at
      : current.expires_at;

  const effectiveActive =
    "is_active" in updates
      ? updates.is_active
      : current.is_active;

  const expirationTimestamp = effectiveExpiration
    ? Date.parse(effectiveExpiration)
    : null;

  if (
    effectiveExpiration &&
    (!Number.isFinite(expirationTimestamp) ||
      expirationTimestamp <= Date.now()) &&
    (
      ("expires_at" in updates && updates.expires_at !== null) ||
      effectiveActive
    )
  ) {
    throw credentialError(
      "La date d'expiration doit être dans le futur pour activer cet identifiant.",
      400
    );
  }

  return repository.update(credentialId, updates);
}
