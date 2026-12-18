-- Clients may send an Idempotency-Key header so retried POSTs don't create duplicates.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS idempotency_key TEXT;

CREATE INDEX IF NOT EXISTS orders_idempotency_key_idx ON orders (customer_id, idempotency_key);
