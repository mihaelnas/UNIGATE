
import { pool } from "../config/database.js";

export async function detectAndRecordOverstays(batchSize = 100) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const sessionsResult = await client.query(
      `SELECT
         cs.session_id,
         cs.vehicle_id,
         cs.entered_at,
         cs.allowed_minutes_snapshot,
         v.plate_number
       FROM campus_sessions cs
       INNER JOIN vehicles v
         ON v.vehicle_id = cs.vehicle_id
       WHERE cs.status = 'active'
         AND cs.overstay_alerted_at IS NULL
         AND cs.allowed_minutes_snapshot IS NOT NULL
         AND cs.entered_at
             + make_interval(mins => cs.allowed_minutes_snapshot)
             <= NOW()
       ORDER BY cs.entered_at ASC
       LIMIT $1
       FOR UPDATE OF cs SKIP LOCKED`,
      [batchSize]
    );

    const alerts = [];

    for (const session of sessionsResult.rows) {
      const updateResult = await client.query(
        `UPDATE campus_sessions
         SET overstay_alerted_at = NOW()
         WHERE session_id = $1
           AND status = 'active'
           AND overstay_alerted_at IS NULL
         RETURNING overstay_alerted_at`,
        [session.session_id]
      );

      if (updateResult.rowCount === 0) {
        continue;
      }

      const alert = {
        session_id: session.session_id,
        vehicle_id: session.vehicle_id,
        plate_number: session.plate_number,
        entered_at: session.entered_at,
        allowed_minutes_snapshot:
          session.allowed_minutes_snapshot,
        overstay_alerted_at:
          updateResult.rows[0].overstay_alerted_at,
      };

      const eventData = {
        session_id: alert.session_id,
        vehicle_id: alert.vehicle_id,
        plate_number: alert.plate_number,
        entered_at: alert.entered_at,
        allowed_minutes_snapshot:
          alert.allowed_minutes_snapshot,
        overstay_alerted_at:
          alert.overstay_alerted_at,
      };

      await client.query(
        `INSERT INTO simulation_events (
           event_type,
           event_data,
           occurred_at
         )
         VALUES (
           'vehicle_overstay_detected',
           $1::jsonb,
           NOW()
         )`,
        [JSON.stringify(eventData)]
      );

      alerts.push(alert);
    }

    await client.query("COMMIT");

    return alerts;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
