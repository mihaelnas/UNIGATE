
import * as repository from "../repositories/simulationEvent.repository.js";

function validationError(message) {
  return Object.assign(new Error(message), {
    statusCode: 400,
  });
}

function parsePositiveInteger(value, fieldName) {
  if (value === undefined || value === "") {
    return undefined;
  }

  const number = Number(value);

  if (!Number.isSafeInteger(number) || number <= 0) {
    throw validationError(
      `${fieldName} doit être un entier positif.`
    );
  }

  return number;
}

function parseDate(value, fieldName) {
  if (value === undefined || value === "") {
    return undefined;
  }

  if (
    typeof value !== "string" ||
    Number.isNaN(Date.parse(value))
  ) {
    throw validationError(
      `${fieldName} doit être une date valide.`
    );
  }

  return new Date(value).toISOString();
}

function parseLimit(value) {
  if (value === undefined || value === "") {
    return 50;
  }

  const limit = Number(value);

  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    throw validationError(
      "limit doit être compris entre 1 et 100."
    );
  }

  return limit;
}

function parseOffset(value) {
  if (value === undefined || value === "") {
    return 0;
  }

  const offset = Number(value);

  if (
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    offset > 1000000
  ) {
    throw validationError(
      "offset doit être compris entre 0 et 1000000."
    );
  }

  return offset;
}

export async function getAllEvents(query) {
  const filters = {
    event_type: undefined,
    barrier_id: parsePositiveInteger(
      query.barrier_id,
      "barrier_id"
    ),
    actor_user_id: parsePositiveInteger(
      query.actor_user_id,
      "actor_user_id"
    ),
    from: parseDate(query.from, "from"),
    to: parseDate(query.to, "to"),
    limit: parseLimit(query.limit),
    offset: parseOffset(query.offset),
  };

  if (query.event_type !== undefined) {
    if (
      typeof query.event_type !== "string" ||
      !query.event_type.trim() ||
      query.event_type.trim().length > 80
    ) {
      throw validationError(
        "event_type doit contenir entre 1 et 80 caractères."
      );
    }

    filters.event_type = query.event_type.trim();
  }

  if (
    filters.from &&
    filters.to &&
    new Date(filters.from) > new Date(filters.to)
  ) {
    throw validationError(
      "La date from ne peut pas être postérieure à la date to."
    );
  }

  const result = await repository.findAll(filters);

  return {
    count: result.total,
    limit: filters.limit,
    offset: filters.offset,
    data: result.data,
  };
}

export async function getEventById(eventId) {
  const id = parsePositiveInteger(eventId, "event_id");

  const event = await repository.findById(id);

  if (!event) {
    throw Object.assign(
      new Error("Événement introuvable."),
      { statusCode: 404 }
    );
  }

  return event;
}


export async function exportAllEvents(query) {
  const result = await getAllEvents({
    ...query,
    limit: undefined,
    offset: undefined,
  });

  return repository.findAllForExport({
    event_type: query.event_type?.trim(),
    barrier_id: parsePositiveInteger(query.barrier_id, "barrier_id"),
    actor_user_id: parsePositiveInteger(query.actor_user_id, "actor_user_id"),
    from: parseDate(query.from, "from"),
    to: parseDate(query.to, "to"),
  });
}
