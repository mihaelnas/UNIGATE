
import { pool } from "../config/database.js";

const DATE_FILTER = `
  attempted_at >= $1::date
  AND attempted_at < ($2::date + INTERVAL '1 day')
`;

export async function getDashboardStatistics() {
  const result = await pool.query(`
    SELECT
      (SELECT COUNT(*)::int FROM vehicles) AS total_vehicles,
      (SELECT COUNT(*)::int FROM vehicles WHERE is_active = TRUE) AS active_vehicles,
      (SELECT COUNT(*)::int FROM vehicles WHERE is_active = FALSE) AS inactive_vehicles,
      (SELECT COUNT(*)::int FROM users) AS total_users,
      (SELECT COUNT(*)::int FROM users WHERE is_active = TRUE) AS active_users,
      (SELECT COUNT(*)::int FROM campus_sessions WHERE status = 'active') AS active_sessions,
      (SELECT COUNT(*)::int FROM visits WHERE created_at >= DATE_TRUNC('day', NOW())) AS visits_today,
      (SELECT COUNT(*)::int FROM access_logs WHERE attempted_at >= DATE_TRUNC('day', NOW())) AS access_attempts_today,
      (SELECT COUNT(*)::int FROM access_logs WHERE attempted_at >= DATE_TRUNC('day', NOW()) AND decision = 'allowed') AS allowed_today,
      (SELECT COUNT(*)::int FROM access_logs WHERE attempted_at >= DATE_TRUNC('day', NOW()) AND decision = 'denied') AS denied_today,
      (SELECT COUNT(*)::int FROM access_logs WHERE attempted_at >= DATE_TRUNC('day', NOW()) AND direction = 'entry' AND decision = 'allowed') AS entries_today,
      (SELECT COUNT(*)::int FROM access_logs WHERE attempted_at >= DATE_TRUNC('day', NOW()) AND direction = 'exit' AND decision = 'allowed') AS exits_today,
      (SELECT COUNT(*)::int FROM campus_sessions WHERE status = 'active' AND overstay_alerted_at IS NOT NULL AND overstay_resolved_at IS NULL) AS active_overstays,
      (SELECT COUNT(*)::int FROM barriers WHERE state = 'open') AS open_barriers,
      (SELECT COUNT(*)::int FROM barriers WHERE state = 'obstructed') AS obstructed_barriers
  `);

  return result.rows[0];
}

export async function getVehicleCategoryStatistics() {
  const result = await pool.query(`
    SELECT
      vc.category_id,
      vc.name AS category_name,
      COUNT(v.vehicle_id)::int AS total,
      COUNT(v.vehicle_id) FILTER (WHERE v.is_active = TRUE)::int AS active
    FROM vehicle_categories vc
    LEFT JOIN vehicles v ON v.category_id = vc.category_id
    GROUP BY vc.category_id, vc.name
    ORDER BY vc.name ASC
  `);

  return result.rows;
}

export async function getBarrierStatistics() {
  const result = await pool.query(`
    SELECT barrier_id, name, direction, state, is_enabled
    FROM barriers
    ORDER BY CASE direction WHEN 'entry' THEN 1 WHEN 'exit' THEN 2 ELSE 3 END
  `);

  return result.rows;
}

export async function getDailyAccessStatistics(from, to) {
  const result = await pool.query(`
    SELECT
      days.day::date AS date,
      COUNT(al.access_log_id)::int AS total,
      COUNT(al.access_log_id) FILTER (WHERE al.decision = 'allowed')::int AS allowed,
      COUNT(al.access_log_id) FILTER (WHERE al.decision = 'denied')::int AS denied,
      COUNT(al.access_log_id) FILTER (WHERE al.direction = 'entry' AND al.decision = 'allowed')::int AS entries,
      COUNT(al.access_log_id) FILTER (WHERE al.direction = 'exit' AND al.decision = 'allowed')::int AS exits
    FROM generate_series($1::date, $2::date, INTERVAL '1 day') AS days(day)
    LEFT JOIN access_logs al
      ON al.attempted_at >= days.day
      AND al.attempted_at < days.day + INTERVAL '1 day'
    GROUP BY days.day
    ORDER BY days.day
  `, [from, to]);

  return result.rows;
}

export async function getDecisionStatistics(from, to) {
  const result = await pool.query(`
    SELECT
      direction,
      decision,
      COUNT(*)::int AS total
    FROM access_logs
    WHERE ${DATE_FILTER}
    GROUP BY direction, decision
    ORDER BY direction, decision
  `, [from, to]);

  return result.rows;
}

export async function getPeakHourStatistics(from, to) {
  const result = await pool.query(`
    SELECT
      hours.hour::int AS hour,
      COUNT(al.access_log_id)::int AS total,
      COUNT(al.access_log_id) FILTER (WHERE al.decision = 'allowed')::int AS allowed,
      COUNT(al.access_log_id) FILTER (WHERE al.decision = 'denied')::int AS denied
    FROM generate_series(0, 23) AS hours(hour)
    LEFT JOIN access_logs al
      ON EXTRACT(HOUR FROM al.attempted_at)::int = hours.hour
      AND ${DATE_FILTER}
    GROUP BY hours.hour
    ORDER BY hours.hour
  `, [from, to]);

  return result.rows;
}

export async function getDenialReasonStatistics(from, to) {
  const result = await pool.query(`
    SELECT
      COALESCE(NULLIF(TRIM(reason_code), ''), 'non_precise') AS reason,
      COUNT(*)::int AS total
    FROM access_logs
    WHERE ${DATE_FILTER}
      AND decision = 'denied'
    GROUP BY COALESCE(NULLIF(TRIM(reason_code), ''), 'non_precise')
    ORDER BY total DESC, reason ASC
  `, [from, to]);

  return result.rows;
}
