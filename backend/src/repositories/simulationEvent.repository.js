
import { pool } from "../config/database.js";

export async function findAll(filters) {
  const conditions = [];
  const values = [];

  function addCondition(sql, value) {
    values.push(value);
    conditions.push(sql.replace("?", `$${values.length}`));
  }

  if (filters.event_type) {
    addCondition("event_type = ?", filters.event_type);
  }

  if (filters.barrier_id !== undefined) {
    addCondition("barrier_id = ?", filters.barrier_id);
  }

  if (filters.actor_user_id !== undefined) {
    addCondition("actor_user_id = ?", filters.actor_user_id);
  }

  if (filters.from) {
    addCondition("occurred_at >= ?::timestamptz", filters.from);
  }

  if (filters.to) {
    addCondition("occurred_at <= ?::timestamptz", filters.to);
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const countResult = await pool.query(
    `SELECT COUNT(*)::int AS total
     FROM simulation_events
     ${whereClause}`,
    values
  );

  const total = countResult.rows[0].total;

  const paginationValues = [
    ...values,
    filters.limit,
    filters.offset,
  ];

  const result = await pool.query(
    `SELECT
       event_id,
       barrier_id,
       event_type,
       event_data,
       occurred_at,
       actor_user_id
     FROM simulation_events
     ${whereClause}
     ORDER BY occurred_at DESC, event_id DESC
     LIMIT $${values.length + 1}
     OFFSET $${values.length + 2}`,
    paginationValues
  );

  return {
    data: result.rows,
    total,
  };
}

export async function findById(eventId) {
  const result = await pool.query(
    `SELECT
       event_id,
       barrier_id,
       event_type,
       event_data,
       occurred_at,
       actor_user_id
     FROM simulation_events
     WHERE event_id = $1`,
    [eventId]
  );

  return result.rows[0] ?? null;
}


export async function findAllForExport(filters) {
  const conditions = [];
  const values = [];

  function addCondition(sql, value) {
    values.push(value);
    conditions.push(sql.replace("?", `$${values.length}`));
  }

  if (filters.event_type) {
    addCondition("event_type = ?", filters.event_type);
  }

  if (filters.barrier_id !== undefined) {
    addCondition("barrier_id = ?", filters.barrier_id);
  }

  if (filters.actor_user_id !== undefined) {
    addCondition("actor_user_id = ?", filters.actor_user_id);
  }

  if (filters.from) {
    addCondition("occurred_at >= ?::timestamptz", filters.from);
  }

  if (filters.to) {
    addCondition("occurred_at <= ?::timestamptz", filters.to);
  }

  const whereClause = conditions.length
    ? `WHERE ${conditions.join(" AND ")}`
    : "";

  const result = await pool.query(
    `SELECT event_id, barrier_id, event_type,
            event_data, occurred_at, actor_user_id
     FROM simulation_events
     ${whereClause}
     ORDER BY occurred_at DESC, event_id DESC`,
    values
  );

  return result.rows;
}
