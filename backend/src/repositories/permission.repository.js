
import { pool } from "../config/database.js";

const SELECT_FIELDS = `
  p.permission_id,
  p.vehicle_id,
  v.plate_number,
  v.brand,
  v.model,
  vc.name AS category_name,
  p.permission_type,
  p.usage_type,
  p.reason,
  p.valid_from,
  p.valid_until,
  p.max_presence_minutes,
  p.status,
  p.created_by,
  u.full_name AS created_by_name,
  p.created_at
`;

const FROM_TABLES = `
  FROM access_permissions p
  JOIN vehicles v ON v.vehicle_id = p.vehicle_id
  JOIN vehicle_categories vc ON vc.category_id = v.category_id
  LEFT JOIN users u ON u.user_id = p.created_by
`;

export async function findAll({
  limit,
  offset,
  vehicleId,
  status,
  permissionType,
}) {
  const conditions = [];
  const values = [];

  if (vehicleId) {
    values.push(vehicleId);
    conditions.push(`p.vehicle_id = $${values.length}`);
  }

  if (status) {
    values.push(status);
    conditions.push(`p.status = $${values.length}`);
  }

  if (permissionType) {
    values.push(permissionType);
    conditions.push(`p.permission_type = $${values.length}`);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  values.push(limit, offset);

  const result = await pool.query(
    `SELECT ${SELECT_FIELDS}
     ${FROM_TABLES}
     ${where}
     ORDER BY p.permission_id DESC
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
     WHERE p.permission_id = $1`,
    [id]
  );

  return result.rows[0] || null;
}

export async function findVehicle(vehicleId) {
  const result = await pool.query(
    `SELECT v.vehicle_id, v.is_active, vc.name AS category_name
     FROM vehicles v
     JOIN vehicle_categories vc ON vc.category_id = v.category_id
     WHERE v.vehicle_id = $1`,
    [vehicleId]
  );

  return result.rows[0] || null;
}

export async function create(data) {
  const result = await pool.query(
    `INSERT INTO access_permissions (
       vehicle_id,
       permission_type,
       usage_type,
       reason,
       valid_from,
       valid_until,
       max_presence_minutes,
       status,
       created_by
     )
     SELECT
       v.vehicle_id,
       $2,
       $3,
       $4,
       COALESCE($5::TIMESTAMPTZ, NOW()),
       $6::TIMESTAMPTZ,
       $7,
       $8,
       u.user_id
     FROM vehicles v
     LEFT JOIN users u
       ON u.user_id = $9
       AND u.is_active = TRUE
     WHERE v.vehicle_id = $1
       AND v.is_active = TRUE
       AND ($9::BIGINT IS NULL OR u.user_id IS NOT NULL)
     RETURNING permission_id`,
    [
      data.vehicle_id,
      data.permission_type,
      data.usage_type,
      data.reason,
      data.valid_from,
      data.valid_until,
      data.max_presence_minutes,
      data.status,
      data.created_by,
    ]
  );

  if (!result.rowCount) return null;

  return findById(result.rows[0].permission_id);
}

export async function update(id, updates) {
  const values = [];
  const assignments = [];

  for (const [key, value] of Object.entries(updates)) {
    values.push(value);
    assignments.push(`${key} = $${values.length}`);
  }

  values.push(id);

  const result = await pool.query(
    `UPDATE access_permissions
     SET ${assignments.join(", ")}
     WHERE permission_id = $${values.length}
     RETURNING permission_id`,
    values
  );

  if (!result.rowCount) return null;

  return findById(result.rows[0].permission_id);
}
