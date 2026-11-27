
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

function validateDate(value, fieldName) {
  if (value === null || value === "") return null;

  if (
    typeof value !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) ||
    Number.isNaN(Date.parse(value))
  ) {
    throw Object.assign(
      new Error(`La date ${fieldName} doit être une date ISO 8601 avec fuseau horaire.`),
      { statusCode: 400 }
    );
  }

  return new Date(value).toISOString();
}

export function validateCreateCredential(body) {
  const {
    credential_type,
    credential_value,
    user_id,
    vehicle_id,
    expires_at,
  } = body;

  if (!["card", "qr"].includes(credential_type)) {
    throw Object.assign(new Error("Type d'identifiant invalide."), {
      statusCode: 400,
    });
  }

  if (
    typeof credential_value !== "string" ||
    credential_value.trim().length < 4 ||
    credential_value.trim().length > 500
  ) {
    throw Object.assign(new Error("La valeur de l'identifiant doit contenir entre 4 et 500 caractères."), {
      statusCode: 400,
    });
  }

  const hasUser = user_id !== undefined && user_id !== null && user_id !== "";
  const hasVehicle = vehicle_id !== undefined && vehicle_id !== null && vehicle_id !== "";

  if (hasUser === hasVehicle) {
    throw Object.assign(
      new Error("L'identifiant doit être associé à un utilisateur ou à un véhicule, mais pas aux deux."),
      { statusCode: 400 }
    );
  }

  const expiration = validateDate(expires_at, "expires_at");

  if (expiration && Date.parse(expiration) <= Date.now()) {
    throw Object.assign(new Error("La date d'expiration doit être dans le futur."), {
      statusCode: 400,
    });
  }

  return {
    credential_type,
    credential_value: credential_value.trim(),
    user_id: hasUser ? validateId(user_id) : null,
    vehicle_id: hasVehicle ? validateId(vehicle_id) : null,
    expires_at: expiration,
  };
}

export function validateUpdateCredential(body) {
  const allowedFields = ["is_active", "expires_at"];
  const keys = Object.keys(body);

  if (keys.length === 0 || keys.some((key) => !allowedFields.includes(key))) {
    throw Object.assign(new Error("Champs de modification invalides."), {
      statusCode: 400,
    });
  }

  const updates = {};

  if ("is_active" in body) {
    if (typeof body.is_active !== "boolean") {
      throw Object.assign(new Error("is_active doit être un booléen."), {
        statusCode: 400,
      });
    }

    updates.is_active = body.is_active;
  }

  if ("expires_at" in body) {
    updates.expires_at = validateDate(body.expires_at, "expires_at");
  }

  return updates;
}
