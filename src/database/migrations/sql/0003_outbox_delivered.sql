-- Publication and consumer completion are separate recoverable delivery states.
ALTER TABLE outbox_events DROP CONSTRAINT outbox_events_status_check;
ALTER TABLE outbox_events ADD CHECK (status IN ('PENDING','PROCESSING','PUBLISHED','FAILED','DELIVERED'));
