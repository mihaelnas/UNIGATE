import { pool } from "../config/database.js";

const SELECT_FIELDS = `
  al.access_log_id,
  al.vehicle_id,
  v.plate_number,
  v.brand,
  v.model,
  vc.name AS category_name,

  al.credential_id,
  c.credential_type,

  al.barrier_id,
  b.name AS barrier_name,
  al.direction,

  al.attempted_at,
  al.decision,
  al.reason_code,

  al.operator_user_id,
  u.full_name AS operator_name,

  al.permission_id,
  p.permission_type,
  p.status AS permission_status,

  al.ocr_candidate,
  al.ocr_confirmed
`;

const FROM_TABLES = `
  FROM access_logs al
  JOIN barriers b
    ON b.barrier_id = al.barrier_id

  LEFT JOIN vehicles v
    ON v.vehicle_id = al.vehicle_id

  LEFT JOIN vehicle_categories vc
    ON vc.category_id = v.category_id

  LEFT JOIN credentials c
    ON c.credential_id = al.credential_id

  LEFT JOIN users u
    ON u.user_id = al.operator_user_id

  LEFT JOIN access_permissions p
    ON p.permission_id = al.permission_id
`;

export async function findAll({
  limit,
  offset,
  vehicleId,
  direction,
  decision,
  barrierId,
  operatorUserId,
  dateFrom,
  dateTo,
}) {
  const conditions = [];
  const values = [];

  if (vehicleId) {
    values.push(vehicleId);
    conditions.push(`al.vehicle_id = $${values.length}`);
  }

  if (direction) {
    values.push(direction);
    conditions.push(`al.direction = $${values.length}`);
  }

  if (decision) {
    values.push(decision);
    conditions.push(`al.decision = $${values.length}`);
  }

  if (barrierId) {
    values.push(barrierId);
    conditions.push(`al.barrier_id = $${values.length}`);
  }

  if (operatorUserId) {
    values.push(operatorUserId);
    conditions.push(`al.operator_user_id = $${values.length}`);
  }

  if (dateFrom) {
    values.push(dateFrom);
    conditions.push(`al.attempted_at >= $${values.length}`);
  }

  if (dateTo) {
    values.push(dateTo);
    conditions.push(`al.attempted_at <= $${values.length}`);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  values.push(limit, offset);

  const result = await pool.query(
    `SELECT ${SELECT_FIELDS}
     ${FROM_TABLES}
     ${where}
     ORDER BY al.attempted_at DESC, al.access_log_id DESC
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
     WHERE al.access_log_id = $1`,
    [id]
  );

  return result.rows[0] || null;
}


export async function findAllForExport(filters) {
  const conditions = [];
  const values = [];

  if (filters.vehicleId) {
    values.push(filters.vehicleId);
    conditions.push(`al.vehicle_id = $${values.length}`);
  }

  if (filters.direction) {
    values.push(filters.direction);
    conditions.push(`al.direction = $${values.length}`);
  }

  if (filters.decision) {
    values.push(filters.decision);
    conditions.push(`al.decision = $${values.length}`);
  }

  if (filters.barrierId) {
    values.push(filters.barrierId);
    conditions.push(`al.barrier_id = $${values.length}`);
  }

  if (filters.operatorUserId) {
    values.push(filters.operatorUserId);
    conditions.push(`al.operator_user_id = $${values.length}`);
  }

  if (filters.dateFrom) {
    values.push(filters.dateFrom);
    conditions.push(`al.attempted_at >= $${values.length}`);
  }

  if (filters.dateTo) {
    values.push(filters.dateTo);
    conditions.push(`al.attempted_at <= $${values.length}`);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const result = await pool.query(
    `SELECT ${SELECT_FIELDS}
     ${FROM_TABLES}
     ${where}
     ORDER BY al.attempted_at DESC, al.access_log_id DESC`,
    values
  );

  return result.rows;
}
