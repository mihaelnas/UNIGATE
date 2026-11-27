import { validatePagination } from "../utils/pagination.js";
import * as repository from "../repositories/unknownVehicle.repository.js";

const BIGINT_MAX = 9223372036854775807n;

const error = (message, statusCode = 400) =>
  Object.assign(new Error(message), { statusCode });

function validateId(value) {
  const id = String(value);

  if (!/^[1-9]\d*$/.test(id)) {
    throw error("Identifiant invalide.");
  }

  if (BigInt(id) > BIGINT_MAX) {
    throw error("Identifiant trop grand.");
  }

  return id;
}

function requiredText(value, field, maxLength) {
  if (typeof value !== "string" || !value.trim()) {
    throw error(`${field} est obligatoire.`);
  }

  const result = value.trim();

  if (result.length > maxLength) {
    throw error(`${field} ne doit pas dépasser ${maxLength} caractères.`);
  }

  return result;
}

function optionalText(value, field, maxLength) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string" || value.trim().length > maxLength) {
    throw error(`${field} est invalide.`);
  }

  return value.trim() || null;
}

function validateExpiry(value) {
  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    Date.parse(value) <= Date.now()
  ) {
    throw error(
      "La date de fin doit être une date ISO 8601 future avec fuseau horaire."
    );
  }

  return new Date(value).toISOString();
}

export async function getRequests(query) {
  const allowedStatuses = ["pending", "accepted", "rejected"];

  if (query.status && !allowedStatuses.includes(query.status)) {
    throw error("Statut de demande invalide.");
  }

  const { limit, offset } = validatePagination(query);

  return repository.findAll({
    status: query.status || null,
    limit,
    offset,
  });
}

export async function getRequest(id) {
  const requestId = validateId(id);
  const request = await repository.findById(requestId);

  if (!request) {
    throw error("Demande introuvable.", 404);
  }

  return request;
}

export async function createRequest(body, actorId) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw error("Données invalides.");
  }

  const plate = requiredText(body.plate_number, "La plaque", 30)
    .toUpperCase();

  const categoryId = validateId(body.category_id);

  return repository.create({
    plate_number: plate,
    category_id: categoryId,
    brand: optionalText(body.brand, "Marque", 80),
    model: optionalText(body.model, "Modèle", 80),
    color: optionalText(body.color, "Couleur", 50),
    visitor_name: optionalText(body.visitor_name, "Nom du visiteur", 150),
    visitor_contact: optionalText(body.visitor_contact, "Contact", 100),
    reason: optionalText(body.reason, "Motif", 1000),
    created_by: validateId(actorId),
  });
}

export async function decideRequest(id, body, actorId) {
  const requestId = validateId(id);

  if (
    !body ||
    typeof body !== "object" ||
    !["accepted", "rejected"].includes(body.status)
  ) {
    throw error("La décision doit être accepted ou rejected.");
  }

  const decision = {
    status: body.status,
    processed_by: validateId(actorId),
    decision_reason: optionalText(
      body.decision_reason,
      "Motif de décision",
      1000
    ),
  };

  if (body.status === "accepted") {
    decision.valid_until = validateExpiry(body.valid_until);

    if (
      !Number.isSafeInteger(body.max_presence_minutes) ||
      body.max_presence_minutes <= 0
    ) {
      throw error(
        "La durée maximale de présence doit être un entier positif."
      );
    }

    if (
      body.usage_type !== undefined &&
      !["dropoff", "parking", "both"].includes(body.usage_type)
    ) {
      throw error("Type d'utilisation invalide.");
    }

    decision.max_presence_minutes = body.max_presence_minutes;
    decision.usage_type = body.usage_type || null;
    decision.permission_reason =
      decision.decision_reason ||
      "Autorisation temporaire après acceptation d'un véhicule inconnu";
  }

  return repository.decide(requestId, decision);
}