
import { pool } from "../config/database.js";

const SELECT_FIELDS = `
  c.credential_id,
  c.credential_type,
  c.user_id,
  u.full_name,
  c.vehicle_id,
  v.plate_number,
  c.is_active,
  c.issued_at,
  c.expires_at
`;

const FROM_TABLES = `
  FROM credentials c
  LEFT JOIN users u ON u.user_id = c.user_id
  LEFT JOIN vehicles v ON v.vehicle_id = c.vehicle_id
`;

export async function findAll({ limit, offset, type, userId, vehicleId }) {
  const conditions = [];
  const values = [];

  if (type) {
    values.push(type);
    conditions.push(`c.credential_type = $${values.length}`);
  }

  if (userId) {
    values.push(userId);
    conditions.push(`c.user_id = $${values.length}`);
  }

  if (vehicleId) {
    values.push(vehicleId);
    conditions.push(`c.vehicle_id = $${values.length}`);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  values.push(limit, offset);

  const result = await pool.query(
    `SELECT ${SELECT_FIELDS}
     ${FROM_TABLES}
     ${where}
     ORDER BY c.credential_id DESC
     LIMIT $${values.length - 1}
     OFFSET $${values.length}`,
    values
  );

  return result.rows;
}

export async function findById(id) {
  const result = await pool.query(
    `SELECT ${SELECT_FIELDS}
     ${FROM_TABLES}
     WHERE c.credential_id = $1`,
    [id]
  );

  return result.rows[0] || null;
}


export async function create(data) {
  const result = await pool.query(
    `INSERT INTO credentials (
       credential_type,
       credential_value_hash,
       user_id,
       vehicle_id,
       expires_at
     )
     SELECT
       $1::VARCHAR(20),
       $2::TEXT,
       u.user_id,
       NULL::BIGINT,
       $5::TIMESTAMPTZ
     FROM users u
     WHERE u.user_id = $3::BIGINT
       AND u.is_active = TRUE
       AND $4::BIGINT IS NULL

     UNION ALL

     SELECT
       $1::VARCHAR(20),
       $2::TEXT,
       NULL::BIGINT,
       v.vehicle_id,
       $5::TIMESTAMPTZ
     FROM vehicles v
     WHERE v.vehicle_id = $4::BIGINT
       AND v.is_active = TRUE
       AND $3::BIGINT IS NULL

     RETURNING credential_id`,
    [
      data.credential_type,
      data.credential_value_hash,
      data.user_id,
      data.vehicle_id,
      data.expires_at,
    ]
  );

  if (result.rowCount === 0) return null;

  return findById(result.rows[0].credential_id);
}


export async function update(id, updates) {
  const fields = [];
  const values = [];

  for (const [key, value] of Object.entries(updates)) {
    values.push(value);
    fields.push(`${key} = $${values.length}`);
  }

  values.push(id);

  const result = await pool.query(
    `UPDATE credentials
     SET ${fields.join(", ")}
     WHERE credential_id = $${values.length}
     RETURNING credential_id`,
    values
  );

  if (result.rowCount === 0) return null;

  return findById(result.rows[0].credential_id);
}


export async function findActiveByHash(hash) {
  const result = await pool.query(
    `SELECT
       c.credential_id,
       c.credential_type,
       c.user_id,
       u.full_name,
       c.vehicle_id,
       v.plate_number,
       v.category_id,
       vc.name AS category_name
     FROM credentials c
     LEFT JOIN users u ON u.user_id = c.user_id
     LEFT JOIN vehicles v ON v.vehicle_id = c.vehicle_id
     LEFT JOIN vehicle_categories vc
       ON vc.category_id = v.category_id
     WHERE c.credential_value_hash = $1
       AND c.is_active = TRUE
       AND (c.expires_at IS NULL OR c.expires_at > NOW())
       AND (c.user_id IS NULL OR u.is_active = TRUE)
       AND (c.vehicle_id IS NULL OR v.is_active = TRUE)
     LIMIT 1`,
    [hash]
  );

  return result.rows[0] || null;
}
