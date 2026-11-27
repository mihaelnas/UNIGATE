import * as repository from "../repositories/accessLog.repository.js";

import {
  validateId,
  validateAccessLogQuery,
} from "../validators/accessLog.validator.js";

export async function getAccessLogs(query) {
  const filters = validateAccessLogQuery(query);

  return repository.findAll(filters);
}

export async function getAccessLog(id) {
  const accessLogId = validateId(id);
  const accessLog = await repository.findById(accessLogId);

  if (!accessLog) {
    throw Object.assign(new Error("Journal d'accès introuvable."), {
      statusCode: 404,
    });
  }

  return accessLog;
}

export async function exportAccessLogs(query) {
  const filters = validateAccessLogQuery({
    ...query,
    limit: "100",
    offset: "0",
  });

  return repository.findAllForExport(filters);
}