
import * as repository from "../repositories/statistics.repository.js";

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

function getReportRange(query = {}) {
  const allowedFields = ["date_from", "date_to"];

  const unknownFields = Object.keys(query).filter(
    (key) => !allowedFields.includes(key)
  );

  if (unknownFields.length) {
    throw Object.assign(
      new Error(`Paramètre(s) inconnu(s) : ${unknownFields.join(", ")}.`),
      { statusCode: 400 }
    );
  }

  const today = new Date();
  const defaultTo = formatDate(today);

  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 29);

  const from = query.date_from || formatDate(start);
  const to = query.date_to || defaultTo;

  function validateDate(value, field) {
    if (
      typeof value !== "string" ||
      !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
      throw Object.assign(
        new Error(`${field} doit respecter le format YYYY-MM-DD.`),
        { statusCode: 400 }
      );
    }

    const parsed = new Date(`${value}T00:00:00.000Z`);

    if (
      Number.isNaN(parsed.getTime()) ||
      formatDate(parsed) !== value
    ) {
      throw Object.assign(
        new Error(`${field} est une date invalide.`),
        { statusCode: 400 }
      );
    }

    return value;
  }

  const validFrom = validateDate(from, "date_from");
  const validTo = validateDate(to, "date_to");

  const startDate = new Date(`${validFrom}T00:00:00.000Z`);
  const endDate = new Date(`${validTo}T00:00:00.000Z`);

  const difference = Math.round(
    (endDate - startDate) / 86400000
  );

  if (difference < 0) {
    throw Object.assign(
      new Error("date_from doit être antérieure ou égale à date_to."),
      { statusCode: 400 }
    );
  }

  if (difference > 365) {
    throw Object.assign(
      new Error("La période maximale autorisée est de 366 jours."),
      { statusCode: 400 }
    );
  }

  return {
    date_from: validFrom,
    date_to: validTo,
  };
}

export async function getDashboardStatistics() {
  const [
    general,
    vehicleCategories,
    barriers,
  ] = await Promise.all([
    repository.getDashboardStatistics(),
    repository.getVehicleCategoryStatistics(),
    repository.getBarrierStatistics(),
  ]);

  return {
    generated_at: new Date().toISOString(),
    general,
    vehicle_categories: vehicleCategories,
    barriers,
  };
}

export async function getDailyReport(query) {
  const range = getReportRange(query);
  const data = await repository.getDailyAccessStatistics(
    range.date_from,
    range.date_to
  );

  return { period: range, data };
}

export async function getDecisionReport(query) {
  const range = getReportRange(query);
  const data = await repository.getDecisionStatistics(
    range.date_from,
    range.date_to
  );

  return { period: range, data };
}

export async function getPeakHourReport(query) {
  const range = getReportRange(query);
  const data = await repository.getPeakHourStatistics(
    range.date_from,
    range.date_to
  );

  return { period: range, data };
}

export async function getDenialReasonReport(query) {
  const range = getReportRange(query);
  const data = await repository.getDenialReasonStatistics(
    range.date_from,
    range.date_to
  );

  return { period: range, data };
}
