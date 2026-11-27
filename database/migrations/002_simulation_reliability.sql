
-- =========================================================
-- UNIGATE - Migration 002
-- Fiabilisation du moteur de simulation
-- PostgreSQL 16
-- =========================================================

BEGIN;

-- 1. JOURNAL : mémoriser la décision prise à l'ouverture
ALTER TABLE access_logs
    ADD COLUMN allowed_minutes_snapshot INTEGER,
    ADD COLUMN passage_confirmed_at TIMESTAMPTZ;

ALTER TABLE access_logs
    ADD CONSTRAINT chk_access_logs_allowed_duration
        CHECK (
            allowed_minutes_snapshot IS NULL
            OR allowed_minutes_snapshot > 0
        ),
    ADD CONSTRAINT chk_access_logs_confirmed_allowed
        CHECK (
            passage_confirmed_at IS NULL
            OR decision = 'allowed'
        );

-- 2. SESSIONS : mémoriser la résolution d'une alerte
ALTER TABLE campus_sessions
    ADD COLUMN overstay_resolved_at TIMESTAMPTZ;

ALTER TABLE campus_sessions
    ADD CONSTRAINT chk_sessions_overstay_resolution
        CHECK (
            overstay_resolved_at IS NULL
            OR overstay_alerted_at IS NOT NULL
        ),
    ADD CONSTRAINT chk_sessions_overstay_dates
        CHECK (
            overstay_resolved_at IS NULL
            OR overstay_resolved_at >= overstay_alerted_at
        );

-- 3. Index pour rechercher efficacement les sessions
-- qui nécessitent une vérification de dépassement.
CREATE INDEX idx_sessions_overstay_monitoring
    ON campus_sessions (entered_at)
    WHERE status = 'active'
      AND allowed_minutes_snapshot IS NOT NULL
      AND overstay_alerted_at IS NULL;

COMMIT;
