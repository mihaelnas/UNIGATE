BEGIN;

CREATE TABLE IF NOT EXISTS access_queue (
    queue_id BIGSERIAL PRIMARY KEY,
    barrier_id BIGINT NOT NULL REFERENCES barriers(barrier_id),
    vehicle_id BIGINT NOT NULL REFERENCES vehicles(vehicle_id),
    direction VARCHAR(10) NOT NULL
        CHECK (direction IN ('entry', 'exit')),
    is_priority BOOLEAN NOT NULL DEFAULT FALSE,
    usage_type VARCHAR(20)
        CHECK (usage_type IN ('dropoff', 'parking', 'both')),
    status VARCHAR(20) NOT NULL DEFAULT 'waiting'
        CHECK (status IN ('waiting', 'called', 'passed', 'cancelled')),
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    called_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_access_queue_active_vehicle
ON access_queue(vehicle_id, direction)
WHERE status IN ('waiting', 'called');

CREATE UNIQUE INDEX IF NOT EXISTS uq_access_queue_called_barrier
ON access_queue(barrier_id)
WHERE status = 'called';

CREATE INDEX IF NOT EXISTS idx_access_queue_order
ON access_queue(barrier_id, status, is_priority DESC, requested_at, queue_id);

COMMIT;