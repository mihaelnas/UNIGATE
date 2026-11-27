import { pool } from "../config/database.js";

// --------------------------------------------------
// VÃ©hicules
// --------------------------------------------------

export async function findActiveVehicleByPlate(plateNumber) {
  const result = await pool.query(
    `SELECT
       v.vehicle_id, v.plate_number, v.brand, v.model, v.color,
       v.category_id, vc.name AS category_name
     FROM vehicles v
     JOIN vehicle_categories vc ON vc.category_id = v.category_id
     WHERE UPPER(BTRIM(v.plate_number)) = UPPER(BTRIM($1))
       AND v.is_active = TRUE
     LIMIT 1`,
    [plateNumber]
  );

  return result.rows[0] ?? null;
}

export async function findActiveVehicleById(vehicleId) {
  const result = await pool.query(
    `SELECT
       v.vehicle_id, v.plate_number, v.brand, v.model, v.color,
       v.category_id, vc.name AS category_name
     FROM vehicles v
     JOIN vehicle_categories vc ON vc.category_id = v.category_id
     WHERE v.vehicle_id = $1 AND v.is_active = TRUE`,
    [vehicleId]
  );

  return result.rows[0] ?? null;
}

export async function findActiveVehiclesByUser(userId) {
  const result = await pool.query(
    `SELECT
       v.vehicle_id, v.plate_number, v.brand, v.model, v.color,
       v.category_id, vc.name AS category_name,
       uv.relationship_type
     FROM user_vehicles uv
     JOIN vehicles v ON v.vehicle_id = uv.vehicle_id
     JOIN vehicle_categories vc ON vc.category_id = v.category_id
     WHERE uv.user_id = $1
       AND v.is_active = TRUE
       AND (uv.valid_from IS NULL OR uv.valid_from <= NOW())
       AND (uv.valid_until IS NULL OR uv.valid_until > NOW())
     ORDER BY v.vehicle_id`,
    [userId]
  );

  return result.rows;
}

// --------------------------------------------------
// BarriÃ¨res et sessions
// --------------------------------------------------

export async function findBarrierByDirection(direction) {
  const result = await pool.query(
    `SELECT barrier_id, name, direction, state, is_enabled
     FROM barriers
     WHERE direction = $1
     LIMIT 1`,
    [direction]
  );

  return result.rows[0] ?? null;
}

export async function findActiveSessionForVehicle(vehicleId) {
  const result = await pool.query(
    `SELECT
       session_id,
       vehicle_id,
       entry_log_id,
       entered_at,
       allowed_minutes_snapshot,
       overstay_alerted_at,
       overstay_resolved_at,
       status
     FROM campus_sessions
     WHERE vehicle_id = $1
       AND status = 'active'
     LIMIT 1`,
    [vehicleId]
  );

  return result.rows[0] ?? null;
}

// --------------------------------------------------
// Autorisations
// --------------------------------------------------

export async function findValidPermission(vehicleId, usageType = null) {
  const result = await pool.query(
    `SELECT
       permission_id,
       vehicle_id,
       permission_type,
       usage_type,
       valid_from,
       valid_until,
       max_presence_minutes,
       status
     FROM access_permissions
     WHERE vehicle_id = $1
       AND status = 'active'
       AND valid_from <= NOW()
       AND (valid_until IS NULL OR valid_until > NOW())
       AND (
         usage_type IS NULL
         OR (
           $2::VARCHAR IS NOT NULL
           AND (usage_type = $2 OR usage_type = 'both')
         )
       )
     ORDER BY valid_from DESC, created_at DESC
     LIMIT 1`,
    [vehicleId, usageType]
  );

  return result.rows[0] ?? null;
}

// --------------------------------------------------
// OpÃ©rations transactionnelles
// --------------------------------------------------

export async function findBarrierForUpdate(client, direction) {
  const result = await client.query(
    `SELECT barrier_id, name, direction, state, is_enabled
     FROM barriers
     WHERE direction = $1
     LIMIT 1
     FOR UPDATE`,
    [direction]
  );

  return result.rows[0] ?? null;
}

export async function updateBarrierState(client, barrierId, state) {
  const result = await client.query(
    `UPDATE barriers
     SET state = $1
     WHERE barrier_id = $2
     RETURNING barrier_id, name, direction, state, is_enabled`,
    [state, barrierId]
  );

  return result.rows[0] ?? null;
}

export async function insertSimulationEvent(
  client,
  {
    barrierId = null,
    eventType,
    eventData = null,
    actorUserId = null,
  }
) {
  const result = await client.query(
    `INSERT INTO simulation_events (
       barrier_id,
       event_type,
       event_data,
       actor_user_id
     )
     VALUES ($1, $2, $3::jsonb, $4)
     RETURNING
       event_id,
       barrier_id,
       event_type,
       event_data,
       occurred_at`,
    [
      barrierId,
      eventType,
      eventData === null ? null : JSON.stringify(eventData),
      actorUserId,
    ]
  );

  const event = result.rows[0];

  if (Array.isArray(client.unigateSocketEvents)) {
    client.unigateSocketEvents.push(event);
  }

  return event;
}

// --------------------------------------------------
// Journaux d'accÃ¨s
// --------------------------------------------------

export async function insertAccessLog(
  client,
  {
    vehicleId = null,
    credentialId = null,
    barrierId,
    direction,
    decision,
    reasonCode = null,
    operatorUserId = null,
    permissionId = null,
    ocrCandidate = null,
    ocrConfirmed = null,
    allowedMinutesSnapshot = null,
  }
) {
  const result = await client.query(
    `INSERT INTO access_logs (
       vehicle_id,
       credential_id,
       barrier_id,
       direction,
       decision,
       reason_code,
       operator_user_id,
       permission_id,
       ocr_candidate,
       ocr_confirmed,
       allowed_minutes_snapshot
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING
       access_log_id,
       vehicle_id,
       barrier_id,
       direction,
       attempted_at,
       decision,
       reason_code,
       permission_id,
       allowed_minutes_snapshot,
       passage_confirmed_at`,
    [
      vehicleId,
      credentialId,
      barrierId,
      direction,
      decision,
      reasonCode,
      operatorUserId,
      permissionId,
      ocrCandidate,
      ocrConfirmed,
      allowedMinutesSnapshot,
    ]
  );

  return result.rows[0];
}

export async function findAllowedAccessLogForPassageForUpdate(
  client,
  { accessLogId, vehicleId, barrierId, direction }
) {
  const result = await client.query(
    `SELECT
       access_log_id,
       vehicle_id,
       barrier_id,
       direction,
       decision,
       permission_id,
       allowed_minutes_snapshot,
       passage_confirmed_at
     FROM access_logs
     WHERE access_log_id = $1
       AND vehicle_id = $2
       AND barrier_id = $3
       AND direction = $4
       AND decision = 'allowed'
       AND passage_confirmed_at IS NULL
     FOR UPDATE`,
    [accessLogId, vehicleId, barrierId, direction]
  );

  return result.rows[0] ?? null;
}

export async function markAccessLogPassageConfirmed(client, accessLogId) {
  const result = await client.query(
    `UPDATE access_logs
     SET passage_confirmed_at = NOW()
     WHERE access_log_id = $1
       AND decision = 'allowed'
       AND passage_confirmed_at IS NULL
     RETURNING access_log_id, passage_confirmed_at`,
    [accessLogId]
  );

  return result.rows[0] ?? null;
}

// --------------------------------------------------
// Verrouillage des vÃ©hicules et autorisations
// --------------------------------------------------

export async function findActiveVehicleByIdForUpdate(client, vehicleId) {
  const result = await client.query(
    `SELECT
       v.vehicle_id,
       v.plate_number,
       v.brand,
       v.model,
       v.color,
       v.category_id,
       vc.name AS category_name,
       v.is_temporary,
       v.is_active AS is_active
     FROM vehicles v
     JOIN vehicle_categories vc ON vc.category_id = v.category_id
     WHERE v.vehicle_id = $1
       AND v.is_active = TRUE
     FOR UPDATE OF v`,
    [vehicleId]
  );

  return result.rows[0] ?? null;
}

export async function findVehicleByIdForUpdate(client, vehicleId) {
  const result = await client.query(
    `SELECT
       v.vehicle_id,
       v.plate_number,
       v.brand,
       v.model,
       v.color,
       v.category_id,
       vc.name AS category_name,
       v.is_temporary,
       v.is_active AS is_active
     FROM vehicles v
     JOIN vehicle_categories vc ON vc.category_id = v.category_id
     WHERE v.vehicle_id = $1
     FOR UPDATE OF v`,
    [vehicleId]
  );

  return result.rows[0] ?? null;
}

export async function findValidPermissionForUpdate(
  client,
  vehicleId,
  usageType = null
) {
  const result = await client.query(
    `SELECT
       permission_id,
       vehicle_id,
       permission_type,
       usage_type,
       reason,
       valid_from,
       valid_until,
       max_presence_minutes,
       status
     FROM access_permissions
     WHERE vehicle_id = $1
       AND status = 'active'
       AND valid_from <= NOW()
       AND (valid_until IS NULL OR valid_until > NOW())
       AND (
         usage_type IS NULL
         OR (
           $2::VARCHAR IS NOT NULL
           AND (usage_type = $2 OR usage_type = 'both')
         )
       )
     ORDER BY valid_from DESC, created_at DESC
     LIMIT 1
     FOR UPDATE`,
    [vehicleId, usageType]
  );

  return result.rows[0] ?? null;
}

// --------------------------------------------------
// Sessions du campus
// --------------------------------------------------

export async function findActiveSessionForUpdate(client, vehicleId) {
  const result = await client.query(
    `SELECT
       session_id,
       vehicle_id,
       entry_log_id,
       entered_at,
       allowed_minutes_snapshot,
       overstay_alerted_at,
       overstay_resolved_at,
       status
     FROM campus_sessions
     WHERE vehicle_id = $1
       AND status = 'active'
     LIMIT 1
     FOR UPDATE`,
    [vehicleId]
  );

  return result.rows[0] ?? null;
}

export async function insertCampusSession(
  client,
  {
    vehicleId,
    entryLogId,
    allowedMinutesSnapshot = null,
  }
) {
  const result = await client.query(
    `INSERT INTO campus_sessions (
       vehicle_id,
       entry_log_id,
       allowed_minutes_snapshot
     )
     VALUES ($1, $2, $3)
     RETURNING
       session_id,
       vehicle_id,
       entry_log_id,
       entered_at,
       allowed_minutes_snapshot,
       status`,
    [vehicleId, entryLogId, allowedMinutesSnapshot]
  );

  return result.rows[0];
}

export async function completeCampusSession(
  client,
  { sessionId, exitLogId }
) {
  const result = await client.query(
    `UPDATE campus_sessions
     SET
       exit_log_id = $1,
       exited_at = NOW(),
       status = 'completed'
     WHERE session_id = $2
       AND status = 'active'
     RETURNING
       session_id,
       vehicle_id,
       entry_log_id,
       exit_log_id,
       entered_at,
       exited_at,
       allowed_minutes_snapshot,
       overstay_alerted_at,
       overstay_resolved_at,
       status`,
    [exitLogId, sessionId]
  );

  return result.rows[0] ?? null;
}
