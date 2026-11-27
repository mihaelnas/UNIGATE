
function validationError(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

function validateId(value, field) {
  const id = String(value ?? "");

  if (!/^[1-9]\d*$/.test(id) || BigInt(id) > 9223372036854775807n) {
    throw validationError(`${field} doit être un identifiant valide.`);
  }

  return id;
}

function validateDate(value, field) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;

  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) ||
    Number.isNaN(Date.parse(value))
  ) {
    throw validationError(
      `${field} doit être une date ISO 8601 avec fuseau horaire.`
    );
  }

  return new Date(value).toISOString();
}

function validateRelationship(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string" || value.trim().length > 50) {
    throw validationError(
      "relationship_type doit être une chaîne de 50 caractères maximum."
    );
  }

  return value.trim();
}

function validateDates(from, until) {
  if (from && until && new Date(until) <= new Date(from)) {
    throw validationError(
      "valid_until doit être postérieur à valid_from."
    );
  }
}

export function validateCreateAssociation(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw validationError("Données invalides.");
  }

  const allowed = [
    "user_id",
    "vehicle_id",
    "relationship_type",
    "valid_from",
    "valid_until"
  ];

  const invalid = Object.keys(data).filter(
    key => !allowed.includes(key)
  );

  if (invalid.length) {
    throw validationError(`Champs non autorisés : ${invalid.join(", ")}`);
  }

  const valid_from = validateDate(data.valid_from, "valid_from");
  const valid_until = validateDate(data.valid_until, "valid_until");

  validateDates(valid_from, valid_until);

  return {
    user_id: validateId(data.user_id, "user_id"),
    vehicle_id: validateId(data.vehicle_id, "vehicle_id"),
    relationship_type: validateRelationship(data.relationship_type),
    valid_from: valid_from ?? null,
    valid_until: valid_until ?? null
  };
}

export function validateUpdateAssociation(data, current) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw validationError("Données invalides.");
  }

  const allowed = [
    "relationship_type",
    "valid_from",
    "valid_until"
  ];

  const keys = Object.keys(data);

  if (!keys.length) {
    throw validationError("Aucune donnée à modifier.");
  }

  const invalid = keys.filter(key => !allowed.includes(key));

  if (invalid.length) {
    throw validationError(`Champs non autorisés : ${invalid.join(", ")}`);
  }

  const result = {};

  if ("relationship_type" in data) {
    result.relationship_type = validateRelationship(
      data.relationship_type
    );
  }

  if ("valid_from" in data) {
    result.valid_from = validateDate(data.valid_from, "valid_from");
  }

  if ("valid_until" in data) {
    result.valid_until = validateDate(data.valid_until, "valid_until");
  }

  const finalFrom = result.valid_from !== undefined
    ? result.valid_from
    : current.valid_from;

  const finalUntil = result.valid_until !== undefined
    ? result.valid_until
    : current.valid_until;

  validateDates(finalFrom, finalUntil);

  return result;
}

export { validateId };
