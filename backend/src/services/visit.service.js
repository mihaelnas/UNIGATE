import * as repository from "../repositories/visit.repository.js";

import {
  validateId,
  validateCreateVisit,
  validateRejectVisit,
  validateListFilters,
} from "../validators/visit.validator.js";

function error(message, statusCode) {
  return Object.assign(new Error(message), { statusCode });
}

export async function getVisits(query) {
  const filters = validateListFilters(query);
  return repository.findAll(filters);
}

export async function getVisit(id) {
  const visitId = validateId(id);
  const visit = await repository.findById(visitId);

  if (!visit) {
    throw error("Visite introuvable.", 404);
  }

  return visit;
}

export async function createVisit(body) {
  const data = validateCreateVisit(body);

  if (Date.parse(data.scheduled_at) < Date.now() - 60000) {
    throw error("La date prévue de la visite ne peut pas être dans le passé.", 400);
  }

  try {
    return await repository.create(data);
  } catch (err) {
    if (err.code === "23503") {
      throw error(
        "Le visiteur ou le véhicule associé n'existe pas.",
        400
      );
    }

    throw err;
  }
}

async function ensureVisitExists(id) {
  const visit = await getVisit(id);
  return visit;
}

async function performTransition(id, action) {
  const visit = await ensureVisitExists(id);
  const updated = await action(visit.visit_id);

  if (!updated) {
    throw error(
      "Cette opération est impossible avec le statut actuel de la visite.",
      409
    );
  }

  return updated;
}

export async function approveVisit(id) {
  return performTransition(id, (visitId) =>
    repository.approve(visitId)
  );
}

export async function rejectVisit(id, body) {
  const data = validateRejectVisit(body);

  return performTransition(id, (visitId) =>
    repository.reject(visitId, data.rejection_reason)
  );
}

export async function checkInVisit(id) {
  return performTransition(id, (visitId) =>
    repository.checkIn(visitId)
  );
}

export async function checkOutVisit(id) {
  return performTransition(id, (visitId) =>
    repository.checkOut(visitId)
  );
}

export async function cancelVisit(id) {
  return performTransition(id, (visitId) =>
    repository.cancel(visitId)
  );
}
