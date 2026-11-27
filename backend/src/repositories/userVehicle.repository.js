
import { pool } from "../config/database.js";

const SELECT_ASSOCIATION = `
  SELECT
    uv.user_vehicle_id,
    uv.user_id,
    u.full_name,
    uv.vehicle_id,
    v.plate_number,
    v.brand,
    v.model,
    uv.relationship_type,
    uv.valid_from,
    uv.valid_until
  FROM user_vehicles uv
  INNER JOIN users u ON u.user_id = uv.user_id
  INNER JOIN vehicles v ON v.vehicle_id = uv.vehicle_id
`;

export async function findAll({ userId, vehicleId, limit, offset }) {
  const conditions = [];
  const values = [];

  if (userId) {
    values.push(userId);
    conditions.push(`uv.user_id = $${values.length}`);
  }

  if (vehicleId) {
    values.push(vehicleId);
    conditions.push(`uv.vehicle_id = $${values.length}`);
  }

  values.push(limit, offset);

  const where = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const result = await pool.query(
    `${SELECT_ASSOCIATION}
     ${where}
     ORDER BY uv.user_vehicle_id DESC
     LIMIT $${values.length - 1}
     OFFSET $${values.length}`,
    values
  );

  return result.rows;
}

export async function findById(id) {
  const result = await pool.query(
    `${SELECT_ASSOCIATION}
     WHERE uv.user_vehicle_id = $1`,
    [id]
  );

  return result.rows[0] || null;
}

export async function create(data) {
  const result = await pool.query(
    `INSERT INTO user_vehicles (
       user_id,
       vehicle_id,
       relationship_type,
       valid_from,
       valid_until
     )
     SELECT $1, $2, $3, $4, $5
     WHERE EXISTS (
       SELECT 1 FROM users
       WHERE user_id = $1 AND is_active = TRUE
     )
     AND EXISTS (
       SELECT 1 FROM vehicles
       WHERE vehicle_id = $2 AND is_active = TRUE
     )
     RETURNING user_vehicle_id`,
    [
      data.user_id,
      data.vehicle_id,
      data.relationship_type,
      data.valid_from,
      data.valid_until
    ]
  );

  if (!result.rowCount) return null;

  return findById(result.rows[0].user_vehicle_id);
}

export async function update(id, data) {
  const fields = Object.keys(data);

  const assignments = fields.map(
    (field, index) => `${field} = $${index + 1}`
  );

  const values = fields.map(field => data[field]);
  values.push(id);

  const result = await pool.query(
    `UPDATE user_vehicles
     SET ${assignments.join(", ")}
     WHERE user_vehicle_id = $${values.length}
     RETURNING user_vehicle_id`,
    values
  );

  if (!result.rowCount) return null;

  return findById(id);
}
