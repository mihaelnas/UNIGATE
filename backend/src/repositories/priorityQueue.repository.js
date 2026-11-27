
import { pool } from "../config/database.js";

export async function findVehicleForQueue(client, vehicleId) {
  const result = await client.query(
    `SELECT
       v.vehicle_id,
       v.is_active AS is_active,
       vc.name AS category_name
     FROM vehicles v
     JOIN vehicle_categories vc
       ON vc.category_id = v.category_id
     WHERE v.vehicle_id = $1
     FOR UPDATE OF v`,
    [vehicleId]
  );

  return result.rows[0] ?? null;
}

export async function findBarrierForQueue(client, direction) {
  const result = await client.query(
    `SELECT barrier_id, direction, is_enabled, state
     FROM barriers
     WHERE direction = $1
     ORDER BY barrier_id
     LIMIT 1
     FOR UPDATE`,
    [direction]
  );

  return result.rows[0] ?? null;
}

export async function findActiveSession(client, vehicleId) {
  const result = await client.query(
    `SELECT session_id
     FROM campus_sessions
     WHERE vehicle_id = $1
       AND status = 'active'
     LIMIT 1
     FOR UPDATE`,
    [vehicleId]
  );

  return result.rows[0] ?? null;
}

export async function findActiveQueueEntry(client, vehicleId, direction) {
  const result = await client.query(
    `SELECT *
     FROM access_queue
     WHERE vehicle_id = $1
       AND direction = $2
       AND status IN ('waiting', 'called')
     LIMIT 1
     FOR UPDATE`,
    [vehicleId, direction]
  );

  return result.rows[0] ?? null;
}

export async function insertQueueEntry(
  client,
  { barrierId, vehicleId, direction, isPriority, usageType }
) {
  const result = await client.query(
    `INSERT INTO access_queue (
       barrier_id,
       vehicle_id,
       direction,
       is_priority,
       usage_type
     )
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [barrierId, vehicleId, direction, isPriority, usageType]
  );

  return result.rows[0];
}

export async function listQueue(direction) {
  const result = await pool.query(
    `SELECT
       q.queue_id,
       q.barrier_id,
       q.vehicle_id,
       v.plate_number,
       v.model,
       v.color,
       vc.name AS category_name,
       q.direction,
       q.is_priority,
       q.usage_type,
       q.status,
       q.requested_at,
       q.called_at
     FROM access_queue q
     JOIN vehicles v
       ON v.vehicle_id = q.vehicle_id
     JOIN vehicle_categories vc
       ON vc.category_id = v.category_id
     WHERE q.direction = $1
       AND q.status IN ('waiting', 'called')
     ORDER BY
       CASE WHEN q.status = 'called' THEN 0 ELSE 1 END,
       q.is_priority DESC,
       q.requested_at ASC,
       q.queue_id ASC`,
    [direction]
  );

  return result.rows;
}

export async function findNextWaiting(client, barrierId) {
  const result = await client.query(
    `SELECT *
     FROM access_queue
     WHERE barrier_id = $1
       AND status = 'waiting'
     ORDER BY
       is_priority DESC,
       requested_at ASC,
       queue_id ASC
     LIMIT 1
     FOR UPDATE SKIP LOCKED`,
    [barrierId]
  );

  return result.rows[0] ?? null;
}

export async function findCalledEntry(client, barrierId) {
  const result = await client.query(
    `SELECT *
     FROM access_queue
     WHERE barrier_id = $1
       AND status = 'called'
     LIMIT 1
     FOR UPDATE`,
    [barrierId]
  );

  return result.rows[0] ?? null;
}

export async function markEntryCalled(client, queueId) {
  const result = await client.query(
    `UPDATE access_queue
     SET status = 'called',
         called_at = NOW()
     WHERE queue_id = $1
       AND status = 'waiting'
     RETURNING *`,
    [queueId]
  );

  return result.rows[0] ?? null;
}

export async function markEntryPassed(client, vehicleId, direction) {
  const result = await client.query(
    `UPDATE access_queue
     SET status = 'passed',
         completed_at = NOW()
     WHERE vehicle_id = $1
       AND direction = $2
       AND status = 'called'
     RETURNING *`,
    [vehicleId, direction]
  );

  return result.rows[0] ?? null;
}

export async function cancelEntry(client, queueId) {
  const result = await client.query(
    `UPDATE access_queue
     SET status = 'cancelled',
         completed_at = NOW()
     WHERE queue_id = $1
       AND status = 'waiting'
     RETURNING *`,
    [queueId]
  );

  return result.rows[0] ?? null;
}
