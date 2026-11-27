
import { pool } from "../config/database.js";

export async function listBarriers() {
  const result = await pool.query(`
    SELECT barrier_id, name, direction, state, is_enabled
    FROM barriers
    ORDER BY CASE direction
      WHEN 'entry' THEN 1
      WHEN 'exit' THEN 2
      ELSE 3
    END
  `);

  return result.rows;
}

export async function updateBarrierEnabled(barrierId, isEnabled, actorUserId) {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const current = await client.query(
      `SELECT barrier_id, name, direction, state, is_enabled
       FROM barriers
       WHERE barrier_id = $1
       FOR UPDATE`,
      [barrierId]
    );

    const barrier = current.rows[0];

    if (!barrier) {
      const error = new Error("Barrière introuvable.");
      error.statusCode = 404;
      throw error;
    }

    if (!isEnabled && barrier.state !== "closed") {
      const error = new Error(
        "Une barrière doit être fermée avant sa désactivation."
      );
      error.statusCode = 409;
      throw error;
    }

    const updated = await client.query(
      `UPDATE barriers
       SET is_enabled = $1
       WHERE barrier_id = $2
       RETURNING barrier_id, name, direction, state, is_enabled`,
      [isEnabled, barrierId]
    );

    await client.query(
      `INSERT INTO simulation_events (
         barrier_id, event_type, event_data, actor_user_id
       )
       VALUES ($1, 'barrier_configuration_updated', $2::jsonb, $3)`,
      [
        barrierId,
        JSON.stringify({
          previous_is_enabled: barrier.is_enabled,
          new_is_enabled: isEnabled,
        }),
        actorUserId,
      ]
    );

    await client.query("COMMIT");

    return updated.rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
