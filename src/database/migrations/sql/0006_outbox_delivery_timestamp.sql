-- Retention measures completed delivery age, never creation or publication age.
ALTER TABLE outbox_events ADD COLUMN delivered_at timestamptz;
