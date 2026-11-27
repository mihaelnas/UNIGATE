import { pool } from "../config/database.js";

const SELECT_FIELDS = `
  cs.session_id,
  cs.vehicle_id,

  v.plate_number,
  v.brand,
  v.model,
  vc.name AS category_name,

  cs.entry_log_id,
  cs.exit_log_id,

  cs.entered_at,
  cs.exited_at,

  cs.allowed_minutes_snapshot,
  cs.overstay_alerted_at,
  cs.status,

  entry_log.decision AS entry_decision,
  entry_log.reason_code AS entry_reason,

  exit_log.decision AS exit_decision,
  exit_log.reason_code AS exit_reason,

  FLOOR(
    EXTRACT(
      EPOCH FROM (
        COALESCE(cs.exited_at, NOW()) - cs.entered_at
      )
    ) / 60
  )::INTEGER AS elapsed_minutes,

  CASE
    WHEN cs.allowed_minutes_snapshot IS NOT NULL
    THEN GREATEST(
      cs.allowed_minutes_snapshot -
      FLOOR(
        EXTRACT(
          EPOCH FROM (
            COALESCE(cs.exited_at, NOW()) - cs.entered_at
          )
        ) / 60
      )::INTEGER,
      0
    )
    ELSE NULL
  END AS remaining_minutes,

  CASE
    WHEN cs.status = 'active'
      AND cs.allowed_minutes_snapshot IS NOT NULL
      AND NOW() > cs.entered_at
        + make_interval(mins => cs.allowed_minutes_snapshot)
    THEN TRUE
    ELSE FALSE
  END AS is_overdue
`;

const FROM_TABLES = `
  FROM campus_sessions cs

  JOIN vehicles v
    ON v.vehicle_id = cs.vehicle_id

  JOIN vehicle_categories vc
    ON vc.category_id = v.category_id

  LEFT JOIN access_logs entry_log
    ON entry_log.access_log_id = cs.entry_log_id

  LEFT JOIN access_logs exit_log
    ON exit_log.access_log_id = cs.exit_log_id
`;

const OVERDUE_CONDITION = `
  (
    cs.status = 'active'
    AND cs.allowed_minutes_snapshot IS NOT NULL
    AND NOW() > cs.entered_at
      + make_interval(mins => cs.allowed_minutes_snapshot)
  )
`;

export async function findAll({
  limit,
  offset,
  vehicleId,
  status,
  dateFrom,
  dateTo,
  overdue,
}) {
  const conditions = [];
  const values = [];

  if (vehicleId) {
    values.push(vehicleId);
    conditions.push(`cs.vehicle_id = $${values.length}`);
  }

  if (status) {
    values.push(status);
    conditions.push(`cs.status = $${values.length}`);
  }

  if (dateFrom) {
    values.push(dateFrom);
    conditions.push(`cs.entered_at >= $${values.length}`);
  }

  if (dateTo) {
    values.push(dateTo);
    conditions.push(`cs.entered_at <= $${values.length}`);
  }

  if (overdue === true) {
    conditions.push(OVERDUE_CONDITION);
  } else if (overdue === false) {
    conditions.push(`NOT ${OVERDUE_CONDITION}`);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  values.push(limit, offset);

  const result = await pool.query(
    `SELECT ${SELECT_FIELDS}
     ${FROM_TABLES}
     ${where}
     ORDER BY cs.entered_at DESC, cs.session_id DESC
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
     WHERE cs.session_id = $1`,
    [id]
  );

  return result.rows[0] || null;
}

export async function findAllForExport(filters) {
  const conditions = [];
  const values = [];

  if (filters.vehicleId) {
    values.push(filters.vehicleId);
    conditions.push(`cs.vehicle_id = $${values.length}`);
  }

  if (filters.status) {
    values.push(filters.status);
    conditions.push(`cs.status = $${values.length}`);
  }

  if (filters.dateFrom) {
    values.push(filters.dateFrom);
    conditions.push(`cs.entered_at >= $${values.length}`);
  }

  if (filters.dateTo) {
    values.push(filters.dateTo);
    conditions.push(`cs.entered_at <= $${values.length}`);
  }

  if (filters.overdue === true) {
    conditions.push(OVERDUE_CONDITION);
  } else if (filters.overdue === false) {
    conditions.push(`NOT ${OVERDUE_CONDITION}`);
  }

  const where = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const result = await pool.query(
    `SELECT ${SELECT_FIELDS}
     ${FROM_TABLES}
     ${where}
     ORDER BY cs.entered_at DESC, cs.session_id DESC`,
    values
  );

  return result.rows;
}
