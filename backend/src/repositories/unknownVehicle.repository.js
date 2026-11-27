
import { pool } from "../config/database.js";

const SELECT_FIELDS = `
    r.request_id,
    r.plate_number,
    r.category_id,
    vc.name AS category_name,
    r.brand,
    r.model,
    r.color,
    r.visitor_name,
    r.visitor_contact,
    r.reason,
    r.status,
    r.vehicle_id,
    r.permission_id,
    r.created_by,
    creator.full_name AS created_by_name,
    r.processed_by,
    processor.full_name AS processed_by_name,
    r.decision_reason,
    r.created_at,
    r.processed_at
`;

const FROM_TABLES = `
    FROM unknown_vehicle_requests r
    JOIN vehicle_categories vc ON vc.category_id = r.category_id
    LEFT JOIN users creator ON creator.user_id = r.created_by
    LEFT JOIN users processor ON processor.user_id = r.processed_by
`;

export async function findAll({ status, limit, offset }) {
    const values = [];
    let where = "";

    if (status) {
        values.push(status);
        where = `WHERE r.status = $${values.length}`;
    }

    values.push(limit, offset);

    const result = await pool.query(
        `SELECT ${SELECT_FIELDS}
         ${FROM_TABLES}
         ${where}
         ORDER BY r.created_at DESC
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
         WHERE r.request_id = $1`,
        [id]
    );

    return result.rows[0] || null;
}

export async function create(data) {
    const result = await pool.query(
        `INSERT INTO unknown_vehicle_requests (
            plate_number,
            category_id,
            brand,
            model,
            color,
            visitor_name,
            visitor_contact,
            reason,
            created_by
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
        RETURNING request_id`,
        [
            data.plate_number,
            data.category_id,
            data.brand,
            data.model,
            data.color,
            data.visitor_name,
            data.visitor_contact,
            data.reason,
            data.created_by
        ]
    );

    return findById(result.rows[0].request_id);
}

export async function decide(id, decision) {
    const client = await pool.connect();

    try {
        await client.query("BEGIN");

        const requestResult = await client.query(
            `SELECT *
             FROM unknown_vehicle_requests
             WHERE request_id = $1
             FOR UPDATE`,
            [id]
        );

        if (!requestResult.rowCount) {
            const error = new Error("Demande introuvable.");
            error.statusCode = 404;
            throw error;
        }

        const request = requestResult.rows[0];

        if (request.status !== "pending") {
            const error = new Error("Cette demande a déjà été traitée.");
            error.statusCode = 409;
            throw error;
        }

        let vehicleId = null;
        let permissionId = null;

        if (decision.status === "accepted") {
            const existingVehicle = await client.query(
                `SELECT vehicle_id
                 FROM vehicles
                 WHERE UPPER(TRIM(plate_number)) = UPPER(TRIM($1))
                   AND is_active = TRUE
                 FOR UPDATE`,
                [request.plate_number]
            );

            if (existingVehicle.rowCount) {
                const error = new Error(
                    "Un véhicule actif possède déjà cette plaque."
                );
                error.statusCode = 409;
                throw error;
            }

            const vehicleResult = await client.query(
                `INSERT INTO vehicles (
                    plate_number,
                    category_id,
                    brand,
                    model,
                    color,
                    is_temporary
                )
                VALUES ($1,$2,$3,$4,$5,TRUE)
                RETURNING vehicle_id`,
                [
                    request.plate_number,
                    request.category_id,
                    request.brand,
                    request.model,
                    request.color
                ]
            );

            vehicleId = vehicleResult.rows[0].vehicle_id;

            const permissionResult = await client.query(
                `INSERT INTO access_permissions (
                    vehicle_id,
                    permission_type,
                    usage_type,
                    reason,
                    valid_from,
                    valid_until,
                    max_presence_minutes,
                    status,
                    created_by
                )
                VALUES (
                    $1,
                    'temporary',
                    $2,
                    $3,
                    NOW(),
                    $4::TIMESTAMPTZ,
                    $5,
                    'active',
                    $6
                )
                RETURNING permission_id`,
                [
                    vehicleId,
                    decision.usage_type,
                    decision.permission_reason,
                    decision.valid_until,
                    decision.max_presence_minutes,
                    decision.processed_by
                ]
            );

            permissionId = permissionResult.rows[0].permission_id;
        }

        const updated = await client.query(
            `UPDATE unknown_vehicle_requests
             SET status = $2,
                 vehicle_id = $3,
                 permission_id = $4,
                 processed_by = $5,
                 decision_reason = $6,
                 processed_at = NOW()
             WHERE request_id = $1
             RETURNING request_id`,
            [
                id,
                decision.status,
                vehicleId,
                permissionId,
                decision.processed_by,
                decision.decision_reason
            ]
        );

        await client.query("COMMIT");

        return findById(updated.rows[0].request_id);
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}
