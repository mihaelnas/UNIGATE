
BEGIN;

CREATE TABLE IF NOT EXISTS unknown_vehicle_requests (
    request_id BIGSERIAL PRIMARY KEY,
    plate_number VARCHAR(30) NOT NULL,
    category_id BIGINT NOT NULL REFERENCES vehicle_categories(category_id),
    brand VARCHAR(80),
    model VARCHAR(80),
    color VARCHAR(50),
    visitor_name VARCHAR(150),
    visitor_contact VARCHAR(100),
    reason TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'accepted', 'rejected')),
    vehicle_id BIGINT REFERENCES vehicles(vehicle_id),
    permission_id BIGINT REFERENCES access_permissions(permission_id),
    created_by BIGINT NOT NULL REFERENCES users(user_id),
    processed_by BIGINT REFERENCES users(user_id),
    decision_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_unknown_vehicle_pending_plate
ON unknown_vehicle_requests (UPPER(TRIM(plate_number)))
WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_unknown_vehicle_requests_status
ON unknown_vehicle_requests(status, created_at DESC);

COMMIT;
