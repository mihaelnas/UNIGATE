import { pool } from "../config/database.js";

export async function findByLoginName(loginName) {
  const result = await pool.query(
    `SELECT
       user_id,
       full_name,
       login_name,
       password_hash,
       role,
       is_active
     FROM users
     WHERE LOWER(login_name) = LOWER($1)
     LIMIT 1`,
    [loginName]
  );

  return result.rows[0] ?? null;
}

export async function findActiveById(userId) {
  const result = await pool.query(
    `SELECT
       user_id,
       full_name,
       login_name,
       role,
       is_active
     FROM users
     WHERE user_id = $1
       AND is_active = TRUE`,
    [userId]
  );

  return result.rows[0] ?? null;
}

export async function createInitialAdmin({
  fullName,
  loginName,
  passwordHash,
}) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Empêche deux initialisations simultanées.
    await client.query(
      "SELECT pg_advisory_xact_lock(71930211)"
    );

    const existing = await client.query(
      `SELECT user_id
       FROM users
       WHERE role = 'admin'
       LIMIT 1`
    );

    if (existing.rowCount > 0) {
      const error = new Error(
        "Un administrateur existe déjà. Initialisation refusée."
      );
      error.statusCode = 409;
      throw error;
    }

    const result = await client.query(
      `INSERT INTO users (
         full_name,
         person_type,
         login_name,
         password_hash,
         role,
         is_active
       )
       VALUES ($1, 'employee', $2, $3, 'admin', TRUE)
       RETURNING
         user_id,
         full_name,
         login_name,
         role,
         is_active`,
      [fullName, loginName, passwordHash]
    );

    await client.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function setPasswordForUser(userId, passwordHash) {
  const result = await pool.query(
    `UPDATE users
     SET password_hash = $1
     WHERE user_id = $2
       AND is_active = TRUE
       AND login_name IS NOT NULL
     RETURNING user_id`,
    [passwordHash, userId]
  );

  return result.rowCount > 0;
}
