-- Keep the oldest order for each (customer_id, idempotency_key) and remove later duplicates,
-- so the unique index below can be built on a table that already has duplicates.
DELETE FROM orders o
USING orders older
WHERE o.idempotency_key IS NOT NULL
  AND o.customer_id = older.customer_id
  AND o.idempotency_key = older.idempotency_key
  AND o.id > older.id;

DELETE FROM order_events e
WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.id = e.order_id);

DROP INDEX IF EXISTS orders_idempotency_key_idx;

CREATE UNIQUE INDEX IF NOT EXISTS orders_customer_idempotency_key_uniq
  ON orders (customer_id, idempotency_key);
