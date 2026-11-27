
import { validatePagination } from "../utils/pagination.js";

const BIGINT_MAX = 9223372036854775807n;

const VALID_STATUSES = [
  "registered",
  "pending",
  "approved",
  "rejected",
  "cancelled",
  "checked_in",
  "completed",
];

function error(message, statusCode = 400) {
  return Object.assign(new Error(message), { statusCode });
}

export function validateId(value) {
  if (!/^[1-9]\d*$/.test(String(value))) {
    throw error("Identifiant invalide.");
  }

  if (BigInt(value) > BIGINT_MAX) {
    throw error("Identifiant trop grand.");
  }

  return String(value);
}

function optionalText(value, field, maxLength, required = false) {
  if (value === undefined || value === null) {
    if (required) throw error(`${field} est obligatoire.`);
    return null;
  }

  if (typeof value !== "string") {
    throw error(`${field} doit être un texte.`);
  }

  const cleaned = value.trim();

  if (required && !cleaned) {
    throw error(`${field} est obligatoire.`);
  }

  if (cleaned.length > maxLength) {
    throw error(`${field} ne doit pas dépasser ${maxLength} caractères.`);
  }

  return cleaned || null;
}

function optionalId(value, field) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  try {
    return validateId(value);
  } catch {
    throw error(`${field} invalide.`);
  }
}

function validateDate(value, field, required = false) {
  if (value === undefined || value === null || value === "") {
    if (required) throw error(`${field} est obligatoire.`);
    return null;
  }

  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) ||
    Number.isNaN(Date.parse(value))
  ) {
    throw error(`${field} doit être une date ISO 8601 avec fuseau horaire.`);
  }

  return new Date(value).toISOString();
}

export function validateCreateVisit(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw error("Données de visite invalides.");
  }

  const visitorName = optionalText(
    body.visitor_name,
    "Le nom du visiteur",
    150,
    true
  );

  const phone = optionalText(body.phone, "Le téléphone", 30);

  const purpose = optionalText(
    body.purpose,
    "Le motif",
    2000,
    true
  );

  const host = optionalText(
    body.host_name_or_service,
    "Le responsable ou service",
    150
  );

  const scheduledAt = validateDate(
    body.scheduled_at,
    "scheduled_at",
    true
  );

  const duration =
    body.expected_duration_minutes === undefined
      ? 60
      : body.expected_duration_minutes;

  if (
    !Number.isInteger(duration) ||
    duration < 1 ||
    duration > 1440
  ) {
    throw error(
      "La durée prévue doit être un nombre entier compris entre 1 et 1440 minutes."
    );
  }

  return {
    visitor_name: visitorName,
    phone,
    purpose,
    host_name_or_service: host,
    scheduled_at: scheduledAt,
    expected_duration_minutes: duration,
    visitor_user_id: optionalId(
      body.visitor_user_id,
      "visitor_user_id"
    ),
    vehicle_id: optionalId(body.vehicle_id, "vehicle_id"),
  };
}

export function validateRejectVisit(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw error("Données de refus invalides.");
  }

  return {
    rejection_reason: optionalText(
      body.rejection_reason,
      "Le motif du refus",
      1000,
      true
    ),
  };
}

export function validateListFilters(query = {}) {
  const { limit, offset } = validatePagination(query);

  if (
    query.status &&
    !VALID_STATUSES.includes(query.status)
  ) {
    throw error("Statut de visite invalide.");
  }

  return {
    limit,
    offset,
    status: query.status || null,
    vehicleId: query.vehicle_id
      ? validateId(query.vehicle_id)
      : null,
  };
}
