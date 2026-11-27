import * as repository from "../repositories/campusSession.repository.js";

import {
  validateId,
  validateCampusSessionQuery,
} from "../validators/campusSession.validator.js";

export async function getCampusSessions(query) {
  const filters = validateCampusSessionQuery(query);
  return repository.findAll(filters);
}

export async function getCampusSession(id) {
  const sessionId = validateId(id);
  const session = await repository.findById(sessionId);

  if (!session) {
    throw Object.assign(new Error("Session de présence introuvable."), {
      statusCode: 404,
    });
  }

  return session;
}

export async function exportCampusSessions(query) {
  const filters = validateCampusSessionQuery(query);
  return repository.findAllForExport(filters);
}