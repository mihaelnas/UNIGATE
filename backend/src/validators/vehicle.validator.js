const BIGINT_MAX = 9223372036854775807n;

const optionalString = (value, field, maxLength) => {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;

  if (typeof value !== "string") {
    throw Object.assign(
      new Error(`${field} doit être une chaîne de caractères.`),
      { statusCode: 400 }
    );
  }

  const cleaned = value.trim();

  if (cleaned.length > maxLength) {
    throw Object.assign(
      new Error(`${field} ne doit pas dépasser ${maxLength} caractères.`),
      { statusCode: 400 }
    );
  }

  return cleaned || null;
};

const validateCategoryId = (value) => {
  const id = String(value ?? "");

  if (!/^[1-9]\d*$/.test(id) || BigInt(id) > BIGINT_MAX) {
    throw Object.assign(
      new Error("category_id doit être un identifiant positif valide."),
      { statusCode: 400 }
    );
  }

  return id;
};

const validateBoolean = (value, field) => {
  if (typeof value !== "boolean") {
    throw Object.assign(
      new Error(`${field} doit être un booléen.`),
      { statusCode: 400 }
    );
  }

  return value;
};

export function validateCreateVehicle(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw Object.assign(new Error("Données invalides."), {
      statusCode: 400,
    });
  }

  const plate = optionalString(data.plate_number, "plate_number", 30);

  return {
    plate_number: plate ? plate.toUpperCase() : null,
    category_id: validateCategoryId(data.category_id),
    brand: optionalString(data.brand, "brand", 80) ?? null,
    model: optionalString(data.model, "model", 80) ?? null,
    color: optionalString(data.color, "color", 50) ?? null,
    is_temporary:
      data.is_temporary === undefined
        ? false
        : validateBoolean(data.is_temporary, "is_temporary"),
  };
}

export function validateUpdateVehicle(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw Object.assign(new Error("Données invalides."), {
      statusCode: 400,
    });
  }

  const allowedFields = [
    "plate_number",
    "category_id",
    "brand",
    "model",
    "color",
    "is_temporary",
  ];

  const keys = Object.keys(data);

  if (keys.length === 0) {
    throw Object.assign(new Error("Aucune donnée à modifier."), {
      statusCode: 400,
    });
  }

  const invalidFields = keys.filter((key) => !allowedFields.includes(key));

  if (invalidFields.length > 0) {
    throw Object.assign(
      new Error(`Champs non autorisés : ${invalidFields.join(", ")}`),
      { statusCode: 400 }
    );
  }

  const result = {};

  if ("plate_number" in data) {
    const plate = optionalString(data.plate_number, "plate_number", 30);
    result.plate_number = plate ? plate.toUpperCase() : null;
  }

  if ("category_id" in data) {
    result.category_id = validateCategoryId(data.category_id);
  }

  if ("brand" in data) {
    result.brand = optionalString(data.brand, "brand", 80);
  }

  if ("model" in data) {
    result.model = optionalString(data.model, "model", 80);
  }

  if ("color" in data) {
    result.color = optionalString(data.color, "color", 50);
  }

  if ("is_temporary" in data) {
    result.is_temporary = validateBoolean(data.is_temporary, "is_temporary");
  }

  return result;
}