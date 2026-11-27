
const allowedPersonTypes = [
  "student",
  "employee",
  "visitor",
  "other"
];

const allowedRoles = [
  "admin",
  "operator",
  "viewer"
];

function error(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

function optionalString(value, field, maxLength) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;

  if (typeof value !== "string") {
    throw error(`${field} doit être une chaîne de caractères.`);
  }

  const cleaned = value.trim();

  if (cleaned.length > maxLength) {
    throw error(`${field} ne doit pas dépasser ${maxLength} caractères.`);
  }

  return cleaned || null;
}

export function validateCreateUser(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw error("Données utilisateur invalides.");
  }

  const fullName = optionalString(data.full_name, "full_name", 150);

  if (!fullName) {
    throw error("Le nom complet est obligatoire.");
  }

  if (!allowedPersonTypes.includes(data.person_type)) {
    throw error("Type de personne invalide.");
  }

  const role = optionalString(data.role, "role", 20) ?? null;

  if (role !== null && !allowedRoles.includes(role)) {
    throw error("Rôle invalide.");
  }

  const email = optionalString(data.email, "email", 150);

  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw error("Adresse e-mail invalide.");
  }

  return {
    university_number: optionalString(
      data.university_number, "university_number", 50
    ) ?? null,
    full_name: fullName,
    email: email ? email.toLowerCase() : null,
    phone: optionalString(data.phone, "phone", 30) ?? null,
    person_type: data.person_type,
    login_name: optionalString(data.login_name, "login_name", 80) ?? null,
    role
  };
}

export function validateUpdateUser(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw error("Données utilisateur invalides.");
  }

  const allowedFields = [
    "university_number",
    "full_name",
    "email",
    "phone",
    "person_type",
    "login_name",
    "role"
  ];

  const keys = Object.keys(data);

  if (!keys.length) {
    throw error("Aucune donnée à modifier.");
  }

  const invalid = keys.filter(key => !allowedFields.includes(key));

  if (invalid.length) {
    throw error(`Champs non autorisés : ${invalid.join(", ")}`);
  }

  const result = {};

  if ("university_number" in data) {
    result.university_number = optionalString(
      data.university_number, "university_number", 50
    );
  }

  if ("full_name" in data) {
    result.full_name = optionalString(data.full_name, "full_name", 150);

    if (!result.full_name) {
      throw error("Le nom complet ne peut pas être vide.");
    }
  }

  if ("email" in data) {
    const email = optionalString(data.email, "email", 150);

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw error("Adresse e-mail invalide.");
    }

    result.email = email ? email.toLowerCase() : null;
  }

  if ("phone" in data) {
    result.phone = optionalString(data.phone, "phone", 30);
  }

  if ("person_type" in data) {
    if (!allowedPersonTypes.includes(data.person_type)) {
      throw error("Type de personne invalide.");
    }

    result.person_type = data.person_type;
  }

  if ("login_name" in data) {
    result.login_name = optionalString(data.login_name, "login_name", 80);
  }

  if ("role" in data) {
    const role = optionalString(data.role, "role", 20) ?? null;

    if (role !== null && !allowedRoles.includes(role)) {
      throw error("Rôle invalide.");
    }

    result.role = role;
  }

  return result;
}
