import { pool } from "../config/database.js";

const SELECT_FIELDS = `
  vi.visit_id,
  vi.visitor_user_id,
  vi.visitor_name,
  vi.phone,
  vi.purpose,
  vi.host_name_or_service,
  vi.vehicle_id,
  v.plate_number,
  v.brand,
  v.model,
  vc.name AS category_name,
  vi.scheduled_at,
  vi.expected_duration_minutes,
  vi.status,
  vi.reviewed_at,
  vi.rejection_reason,
  vi.checked_in_at,
  vi.checked_out_at,
  vi.created_at,
  vi.updated_at
`;

const FROM_TABLES = `
  FROM visits vi
  LEFT JOIN vehicles v ON v.vehicle_id = vi.vehicle_id
  LEFT JOIN vehicle_categories vc ON vc.category_id = v.category_id
`;

export async function findAll({ limit, offset, status, vehicleId }) {
  const conditions = [];
  const values = [];

  if (status) {
    values.push(status);
    conditions.push(`vi.status = $${values.length}`);
  }

  if (vehicleId) {
    values.push(vehicleId);
    conditions.push(`vi.vehicle_id = $${values.length}`);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  values.push(limit, offset);

  const result = await pool.query(
    `SELECT ${SELECT_FIELDS}
     ${FROM_TABLES}
     ${where}
     ORDER BY vi.visit_id DESC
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
     WHERE vi.visit_id = $1`,
    [id]
  );

  return result.rows[0] || null;
}

export async function create(data) {
  const result = await pool.query(
    `INSERT INTO visits (
       visitor_user_id,
       visitor_name,
       phone,
       purpose,
       host_name_or_service,
       vehicle_id,
       scheduled_at,
       expected_duration_minutes,
       status
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7::TIMESTAMPTZ, $8, 'pending')
     RETURNING visit_id`,
    [
      data.visitor_user_id,
      data.visitor_name,
      data.phone,
      data.purpose,
      data.host_name_or_service,
      data.vehicle_id,
      data.scheduled_at,
      data.expected_duration_minutes,
    ]
  );

  return findById(result.rows[0].visit_id);
}

async function transition(id, allowedStatuses, newStatus, extra = {}) {
  const values = [newStatus, id, allowedStatuses];

  let extraSql = "";

  if ("rejection_reason" in extra) {
    values.push(extra.rejection_reason);
    extraSql = `, rejection_reason = $${values.length}`;
  }

  if (newStatus === "approved" || newStatus === "rejected") {
    extraSql += ", reviewed_at = NOW()";
  }

  if (newStatus === "checked_in") {
    extraSql += ", checked_in_at = NOW()";
  }

  if (newStatus === "completed") {
    extraSql += ", checked_out_at = NOW()";
  }

  const result = await pool.query(
    `UPDATE visits
     SET status = $1,
         updated_at = NOW()
         ${extraSql}
     WHERE visit_id = $2
       AND status = ANY($3::VARCHAR[])
     RETURNING visit_id`,
    values
  );

  if (!result.rowCount) return null;

  return findById(result.rows[0].visit_id);
}

export function approve(id) {
  return transition(id, ["pending"], "approved");
}

export function reject(id, reason) {
  return transition(id, ["pending"], "rejected", {
    rejection_reason: reason,
  });
}

export function checkIn(id) {
  return transition(id, ["approved"], "checked_in");
}

export function checkOut(id) {
  return transition(id, ["checked_in"], "completed");
}

export function cancel(id) {
  return transition(id, ["pending", "approved"], "cancelled");
}
