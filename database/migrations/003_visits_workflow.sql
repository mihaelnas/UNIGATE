BEGIN;

ALTER TABLE visits
    ADD COLUMN IF NOT EXISTS vehicle_id BIGINT
        REFERENCES vehicles(vehicle_id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS scheduled_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS expected_duration_minutes INTEGER
        NOT NULL DEFAULT 60,
    ADD COLUMN IF NOT EXISTS status VARCHAR(20)
        NOT NULL DEFAULT 'registered',
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
    ADD COLUMN IF NOT EXISTS checked_in_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS checked_out_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ
        NOT NULL DEFAULT NOW();

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'visits_status_check'
          AND conrelid = 'visits'::regclass
    ) THEN
        ALTER TABLE visits
            ADD CONSTRAINT visits_status_check
            CHECK (
                status IN (
                    'registered',
                    'pending',
                    'approved',
                    'rejected',
                    'cancelled',
                    'checked_in',
                    'completed'
                )
            );
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'visits_duration_check'
          AND conrelid = 'visits'::regclass
    ) THEN
        ALTER TABLE visits
            ADD CONSTRAINT visits_duration_check
            CHECK (expected_duration_minutes > 0);
    END IF;

    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'visits_checkout_check'
          AND conrelid = 'visits'::regclass
    ) THEN
        ALTER TABLE visits
            ADD CONSTRAINT visits_checkout_check
            CHECK (
                checked_out_at IS NULL
                OR (
                    checked_in_at IS NOT NULL
                    AND checked_out_at >= checked_in_at
                )
            );
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_visits_status
    ON visits(status);

CREATE INDEX IF NOT EXISTS idx_visits_scheduled_at
    ON visits(scheduled_at);

CREATE INDEX IF NOT EXISTS idx_visits_vehicle_id
    ON visits(vehicle_id);

CREATE INDEX IF NOT EXISTS idx_visits_created_at
    ON visits(created_at DESC);

COMMIT;