
import { pool } from "../config/database.js";

const SELECT_USER = `
  SELECT
    user_id,
    university_number,
    full_name,
    email,
    phone,
    person_type,
    login_name,
    role,
    is_active,
    created_at
  FROM users
`;

export async function findAll({ includeInactive, limit, offset }) {
  const result = await pool.query(
    `${SELECT_USER}
     ${includeInactive ? "" : "WHERE is_active = TRUE"}
     ORDER BY created_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );

  return result.rows;
}

export async function findById(id) {
  const result = await pool.query(
    `${SELECT_USER} WHERE user_id = $1`,
    [id]
  );

  return result.rows[0] || null;
}

export async function create(data) {
  const result = await pool.query(
    `INSERT INTO users (
      university_number,
      full_name,
      email,
      phone,
      person_type,
      login_name,
      role
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING user_id`,
    [
      data.university_number,
      data.full_name,
      data.email,
      data.phone,
      data.person_type,
      data.login_name,
      data.role
    ]
  );

  return findById(result.rows[0].user_id);
}

export async function update(id, data) {
  const fields = Object.keys(data);

  const assignments = fields.map(
    (field, index) => `${field} = $${index + 1}`
  );

  const values = fields.map(field => data[field]);
  values.push(id);

  const result = await pool.query(
    `UPDATE users
     SET ${assignments.join(", ")}
     WHERE user_id = $${values.length}
       AND is_active = TRUE
     RETURNING user_id`,
    values
  );

  if (!result.rowCount) return null;

  return findById(id);
}

export async function deactivate(id) {
  const result = await pool.query(
    `UPDATE users
     SET is_active = FALSE
     WHERE user_id = $1 AND is_active = TRUE
     RETURNING user_id`,
    [id]
  );

  return result.rowCount > 0;
}
