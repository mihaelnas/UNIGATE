
const BIGINT_MAX = 9223372036854775807n;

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
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;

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

function validateUsageType(value) {
  if (value === undefined || value === null || value === "") return null;

  if (!["dropoff", "parking", "both"].includes(value)) {
    throw Object.assign(new Error("Type d'utilisation invalide."), {
      statusCode: 400,
    });
  }

  return value;
}

function validateDuration(value) {
  if (value === undefined || value === null || value === "") return null;

  if (!Number.isInteger(value) || value <= 0) {
    throw Object.assign(
      new Error("La durée maximale doit être un nombre entier positif."),
      { statusCode: 400 }
    );
  }

  return value;
}

function validateStatus(value, allowed) {
  if (value === undefined) return undefined;

  if (!allowed.includes(value)) {
    throw Object.assign(new Error("Statut d'autorisation invalide."), {
      statusCode: 400,
    });
  }

  return value;
}

export function validateCreatePermission(body) {
  const permissionType = body.permission_type;

  if (!["permanent", "temporary"].includes(permissionType)) {
    throw Object.assign(new Error("Type d'autorisation invalide."), {
      statusCode: 400,
    });
  }

  const validFrom = validateDate(body.valid_from, "valid_from");
  const validUntil = validateDate(body.valid_until, "valid_until");
  const maxPresence = validateDuration(body.max_presence_minutes);

  if (permissionType === "temporary") {
    if (!validUntil || !maxPresence) {
      throw Object.assign(
        new Error("Une autorisation temporaire exige une date de fin et une durée maximale de présence."),
        { statusCode: 400 }
      );
    }
  }

  const effectiveStart = validFrom || new Date().toISOString();

  if (validUntil && Date.parse(validUntil) <= Date.parse(effectiveStart)) {
    throw Object.assign(
      new Error("La date de fin doit être postérieure à la date de début."),
      { statusCode: 400 }
    );
  }

  const status = validateStatus(
    body.status,
    ["pending", "active"]
  ) || "active";

  if (body.reason !== undefined && body.reason !== null &&
      typeof body.reason !== "string") {
    throw Object.assign(new Error("Le motif doit être un texte."), {
      statusCode: 400,
    });
  }

  return {
    vehicle_id: validateId(body.vehicle_id),
    permission_type: permissionType,
    usage_type: validateUsageType(body.usage_type),
    reason: body.reason?.trim() || null,
    valid_from: validFrom || null,
    valid_until: validUntil || null,
    max_presence_minutes: maxPresence,
    status,
    created_by:
      body.created_by === undefined || body.created_by === null ||
      body.created_by === ""
        ? null
        : validateId(body.created_by),
  };
}

export function validateUpdatePermission(body, current) {
  const allowed = [
    "usage_type",
    "reason",
    "valid_until",
    "max_presence_minutes",
    "status",
  ];

  const keys = Object.keys(body);

  if (!keys.length || keys.some((key) => !allowed.includes(key))) {
    throw Object.assign(new Error("Champs de modification invalides."), {
      statusCode: 400,
    });
  }

  const updates = {};

  if ("usage_type" in body) {
    updates.usage_type = validateUsageType(body.usage_type);
  }

  if ("reason" in body) {
    if (body.reason !== null && typeof body.reason !== "string") {
      throw Object.assign(new Error("Le motif doit être un texte."), {
        statusCode: 400,
      });
    }
    updates.reason = body.reason?.trim() || null;
  }

  if ("valid_until" in body) {
    updates.valid_until = validateDate(body.valid_until, "valid_until");
  }

  if ("max_presence_minutes" in body) {
    updates.max_presence_minutes = validateDuration(body.max_presence_minutes);
  }

  if ("status" in body) {
    updates.status = validateStatus(body.status, [
      "pending",
      "active",
      "expired",
      "revoked",
      "rejected",
    ]);
  }

  const effectiveEnd = "valid_until" in updates
    ? updates.valid_until
    : current.valid_until;

  const effectiveDuration = "max_presence_minutes" in updates
    ? updates.max_presence_minutes
    : current.max_presence_minutes;

  if (current.permission_type === "temporary") {
    if (!effectiveEnd || !effectiveDuration) {
      throw Object.assign(
        new Error("Une autorisation temporaire doit conserver une date de fin et une durée maximale."),
        { statusCode: 400 }
      );
    }
  }

  if (
    effectiveEnd &&
    Date.parse(effectiveEnd) <= Date.parse(current.valid_from)
  ) {
    throw Object.assign(
      new Error("La date de fin doit être postérieure à la date de début."),
      { statusCode: 400 }
    );
  }

  return updates;
}
