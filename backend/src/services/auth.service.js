import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import {
  timingSafeEqual,
} from "node:crypto";

import * as repository from "../repositories/auth.repository.js";

function authError(message, statusCode = 400) {
  return Object.assign(new Error(message), { statusCode });
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret.length < 32) {
    throw authError(
      "JWT_SECRET doit contenir au moins 32 caractères.",
      500
    );
  }

  return secret;
}

function validatePassword(password) {
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 72
  ) {
    throw authError(
      "Le mot de passe doit contenir entre 12 et 72 caractères."
    );
  }
}

function validateLoginName(loginName) {
  if (
    typeof loginName !== "string" ||
    !/^[a-zA-Z0-9._-]{3,80}$/.test(loginName.trim())
  ) {
    throw authError(
      "Le nom de connexion doit contenir entre 3 et 80 caractères et utiliser uniquement lettres, chiffres, points, tirets ou underscores."
    );
  }

  return loginName.trim().toLowerCase();
}

function validateFullName(fullName) {
  if (
    typeof fullName !== "string" ||
    !fullName.trim() ||
    fullName.trim().length > 150
  ) {
    throw authError("Le nom complet est obligatoire.");
  }

  return fullName.trim();
}

function verifyBootstrapToken(receivedToken) {
  const expectedToken = process.env.ADMIN_BOOTSTRAP_TOKEN;

  if (
    typeof expectedToken !== "string" ||
    expectedToken.length < 32 ||
    typeof receivedToken !== "string"
  ) {
    throw authError(
      "Initialisation administrateur non autorisée.",
      403
    );
  }

  const received = Buffer.from(receivedToken);
  const expected = Buffer.from(expectedToken);

  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  ) {
    throw authError(
      "Initialisation administrateur non autorisée.",
      403
    );
  }
}

function createToken(user) {
  return jwt.sign(
    {
      role: user.role,
    },
    getJwtSecret(),
    {
      subject: String(user.user_id),
      expiresIn: process.env.JWT_EXPIRES_IN || "8h",
      issuer: "unigate-api",
      audience: "unigate-client",
    }
  );
}

export async function bootstrapAdmin(body, bootstrapToken) {
  verifyBootstrapToken(bootstrapToken);

  const fullName = validateFullName(body.full_name);
  const loginName = validateLoginName(body.login_name);

  validatePassword(body.password);

  const passwordHash = await bcrypt.hash(body.password, 12);

  const user = await repository.createInitialAdmin({
    fullName,
    loginName,
    passwordHash,
  });

  return {
    user,
    token: createToken(user),
  };
}

export async function login(body) {
  if (
    typeof body.login_name !== "string" ||
    typeof body.password !== "string"
  ) {
    throw authError("Nom de connexion et mot de passe obligatoires.");
  }

  const loginName = body.login_name.trim().toLowerCase();
  const user = await repository.findByLoginName(loginName);

  if (
    !user ||
    !user.is_active ||
    !user.password_hash ||
    !user.role
  ) {
    throw authError(
      "Nom de connexion ou mot de passe incorrect.",
      401
    );
  }

  const passwordIsValid = await bcrypt.compare(
    body.password,
    user.password_hash
  );

  if (!passwordIsValid) {
    throw authError(
      "Nom de connexion ou mot de passe incorrect.",
      401
    );
  }

  return {
    user: {
      user_id: user.user_id,
      full_name: user.full_name,
      login_name: user.login_name,
      role: user.role,
    },
    token: createToken(user),
  };
}

export async function getCurrentUser(userId) {
  const user = await repository.findActiveById(userId);

  if (!user || !user.role) {
    throw authError("Compte utilisateur indisponible.", 401);
  }

  return user;
}

export async function setUserPassword(userId, password) {
  if (!/^[1-9]\d*$/.test(String(userId))) {
    throw authError("Identifiant utilisateur invalide.");
  }

  validatePassword(password);

  const passwordHash = await bcrypt.hash(password, 12);

  const updated = await repository.setPasswordForUser(
    userId,
    passwordHash
  );

  if (!updated) {
    throw authError(
      "Utilisateur introuvable, inactif ou sans nom de connexion.",
      404
    );
  }

  return {
    message: "Mot de passe défini avec succès.",
  };
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getJwtSecret(), {
    issuer: "unigate-api",
    audience: "unigate-client",
  });
}
