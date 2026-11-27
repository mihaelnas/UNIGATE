import { validatePagination } from "../utils/pagination.js";
const BIGINT_MAX = 9223372036854775807n;

const VALID_DIRECTIONS = ["entry", "exit"];
const VALID_DECISIONS = ["allowed", "denied"];

export function validateId(value) {
  if (!/^[1-9]\d*$/.test(String(value))) {
    throw Object.assign(new Error("Identifiant invalide."), {
      statusCode: 400,
    });
  }

  if (BigInt(value) > BIGINT_MAX) {
    throw Object.assign(new Error("Identifiant trop grand."), {
      statusCode: 400,
    });
  }

  return String(value);
}

function validateDate(value, field) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) ||
    Number.isNaN(Date.parse(value))
  ) {
    throw Object.assign(
      new Error(`${field} doit être une date ISO 8601 avec fuseau horaire.`),
      { statusCode: 400 }
    );
  }

  return new Date(value).toISOString();
}



export function validateAccessLogQuery(query) {
  const pagination = validatePagination(query);

  const allowedFields = [
    "vehicle_id",
    "direction",
    "decision",
    "barrier_id",
    "operator_user_id",
    "date_from",
    "date_to",
    "limit",
    "offset",
  ];

  const unknownFields = Object.keys(query).filter(
    (key) => !allowedFields.includes(key)
  );

  if (unknownFields.length) {
    throw Object.assign(
      new Error(`Paramètre(s) inconnu(s) : ${unknownFields.join(", ")}.`),
      { statusCode: 400 }
    );
  }

  const direction = query.direction || null;
  const decision = query.decision || null;

  if (direction && !VALID_DIRECTIONS.includes(direction)) {
    throw Object.assign(new Error("Direction invalide."), {
      statusCode: 400,
    });
  }

  if (decision && !VALID_DECISIONS.includes(decision)) {
    throw Object.assign(new Error("Décision invalide."), {
      statusCode: 400,
    });
  }

  const dateFrom = validateDate(query.date_from, "date_from");
  const dateTo = validateDate(query.date_to, "date_to");

  if (dateFrom && dateTo && Date.parse(dateFrom) > Date.parse(dateTo)) {
    throw Object.assign(
      new Error("date_from doit être antérieure ou égale à date_to."),
      { statusCode: 400 }
    );
  }

  return {
    vehicleId: query.vehicle_id ? validateId(query.vehicle_id) : null,
    direction,
    decision,
    barrierId: query.barrier_id ? validateId(query.barrier_id) : null,
    operatorUserId: query.operator_user_id
      ? validateId(query.operator_user_id)
      : null,
    dateFrom,
    dateTo,
    limit: pagination.limit,
    offset: pagination.offset,
  };
}
