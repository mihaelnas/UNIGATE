
BEGIN;

CREATE INDEX IF NOT EXISTS idx_campus_sessions_active_overstay_check
ON campus_sessions (entered_at)
WHERE status = 'active'
  AND overstay_alerted_at IS NULL;

COMMIT;
