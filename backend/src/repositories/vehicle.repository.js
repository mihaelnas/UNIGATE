
import { pool } from "../config/database.js";

const SELECT_VEHICLE = `
  SELECT
    v.vehicle_id,
    v.plate_number,
    v.category_id,
    vc.name AS category_name,
    v.brand,
    v.model,
    v.color,
    v.is_temporary,
    v.is_active,
    v.created_at
  FROM vehicles v
  INNER JOIN vehicle_categories vc
    ON vc.category_id = v.category_id
`;

export async function findAll({ includeInactive, limit, offset }) {
  const result = await pool.query(
    `${SELECT_VEHICLE}
     ${includeInactive ? "" : "WHERE v.is_active = TRUE"}
     ORDER BY v.created_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );

  return result.rows;
}

export async function findById(id) {
  const result = await pool.query(
    `${SELECT_VEHICLE}
     WHERE v.vehicle_id = $1`,
    [id]
  );

  return result.rows[0] || null;
}

export async function create(data) {
  const result = await pool.query(
    `INSERT INTO vehicles (
       plate_number,
       category_id,
       brand,
       model,
       color,
       is_temporary
     )
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING vehicle_id`,
    [
      data.plate_number,
      data.category_id,
      data.brand,
      data.model,
      data.color,
      data.is_temporary
    ]
  );

  return findById(result.rows[0].vehicle_id);
}

export async function update(id, data) {
  const fields = Object.keys(data);

  const assignments = fields.map(
    (field, index) => `${field} = $${index + 1}`
  );

  const values = fields.map((field) => data[field]);

  values.push(id);

  const result = await pool.query(
    `UPDATE vehicles
     SET ${assignments.join(", ")}
     WHERE vehicle_id = $${values.length}
       AND is_active = TRUE
     RETURNING vehicle_id`,
    values
  );

  if (result.rowCount === 0) return null;

  return findById(id);
}

export async function deactivate(id) {
  const result = await pool.query(
    `UPDATE vehicles
     SET is_active = FALSE
     WHERE vehicle_id = $1
       AND is_active = TRUE
     RETURNING vehicle_id`,
    [id]
  );

  return result.rowCount > 0;
}
