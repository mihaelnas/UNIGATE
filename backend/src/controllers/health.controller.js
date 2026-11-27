
import { pool } from "../config/database.js";

export async function getHealth(req, res) {
  try {
    const result = await pool.query(`
      SELECT
        NOW() AS server_time,
        current_database() AS database_name,
        version() AS database_version
    `);

    res.status(200).json({
      success: true,
      message: "UniGate API fonctionne correctement.",
      services: {
        api: "online",
        database: "online",
      },
      database: {
        name: result.rows[0].database_name,
        serverTime: result.rows[0].server_time,
        version: result.rows[0].database_version,
      },
    });
  } catch (error) {
    console.error("Health check error:", error.message);

    res.status(503).json({
      success: false,
      message: "La base de données est indisponible.",
      services: {
        api: "online",
        database: "offline",
      },
    });
  }
}
