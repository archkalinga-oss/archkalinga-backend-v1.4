-- Parking retains intent and diagnostics without introducing another domain table.
ALTER TABLE outbox_events DROP CONSTRAINT outbox_events_status_check;
ALTER TABLE outbox_events ADD CHECK (status IN ('PENDING','PROCESSING','PUBLISHED','FAILED','DELIVERED','PARKED'));
