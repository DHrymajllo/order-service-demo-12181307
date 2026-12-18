import { pool } from './db';

export interface OrderItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

export interface Order {
  id: number;
  customerId: string;
  status: 'pending' | 'cancelled';
  totalCents: number;
  items: OrderItem[];
  idempotencyKey: string | null;
  createdAt: string;
}

export const MAX_PENDING_ORDERS_PER_CUSTOMER = 20;

export class TooManyPendingOrdersError extends Error {}

export interface CreateOrderInput {
  customerId: string;
  items: OrderItem[];
  idempotencyKey?: string;
}

function rowToOrder(row: any): Order {
  return {
    id: Number(row.id),
    customerId: row.customer_id,
    status: row.status,
    totalCents: Number(row.total_cents),
    items: row.items,
    idempotencyKey: row.idempotency_key,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export function validateItems(items: unknown): items is OrderItem[] {
  return (
    Array.isArray(items) &&
    items.length > 0 &&
    items.every(
      (i) =>
        i &&
        typeof i.sku === 'string' &&
        Number.isInteger(i.quantity) &&
        i.quantity > 0 &&
        Number.isInteger(i.unitPriceCents) &&
        i.unitPriceCents >= 0,
    )
  );
}

export function computeTotal(items: OrderItem[]): number {
  return items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
}

/**
 * Creates an order. When an idempotency key is supplied, a retried request
 * returns the order created by the first request instead of a new one.
 */
export async function createOrder(
  input: CreateOrderInput,
): Promise<{ order: Order; created: boolean }> {
  const client = await pool.connect();
  try {
    // One transaction, so the idempotency check, the pending limit and the insert see the same data.
    await client.query('BEGIN');

    if (input.idempotencyKey) {
      const existing = await client.query(
        'SELECT * FROM orders WHERE customer_id = $1 AND idempotency_key = $2 LIMIT 1',
        [input.customerId, input.idempotencyKey],
      );
      if (existing.rows.length > 0) {
        await client.query('COMMIT');
        return { order: rowToOrder(existing.rows[0]), created: false };
      }
    }

    const pending = await client.query(
      `SELECT count(*)::int AS n FROM orders WHERE customer_id = $1 AND status = 'pending'`,
      [input.customerId],
    );
    if (pending.rows[0].n >= MAX_PENDING_ORDERS_PER_CUSTOMER) {
      throw new TooManyPendingOrdersError(
        `customer ${input.customerId} already has ${pending.rows[0].n} pending orders`,
      );
    }

    const total = computeTotal(input.items);
    const result = await client.query(
      `INSERT INTO orders (customer_id, status, total_cents, items, idempotency_key)
       VALUES ($1, 'pending', $2, $3, $4)
       ON CONFLICT (customer_id, idempotency_key) DO NOTHING
       RETURNING *`,
      [input.customerId, total, JSON.stringify(input.items), input.idempotencyKey ?? null],
    );
    if (result.rows.length === 0) {
      // Another request with the same key committed first: return its order.
      const existing = await client.query(
        'SELECT * FROM orders WHERE customer_id = $1 AND idempotency_key = $2',
        [input.customerId, input.idempotencyKey],
      );
      await client.query('COMMIT');
      return { order: rowToOrder(existing.rows[0]), created: false };
    }
    await client.query('COMMIT');
    return { order: rowToOrder(result.rows[0]), created: true };
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Appends to the order history table. Callers don't need to wait for it. */
export async function recordEvent(orderId: number, type: string): Promise<void> {
  await pool.query('INSERT INTO order_events (order_id, type) VALUES ($1, $2)', [orderId, type]);
}

export async function getOrder(id: number): Promise<Order | null> {
  const result = await pool.query('SELECT * FROM orders WHERE id = $1', [id]);
  return result.rows.length ? rowToOrder(result.rows[0]) : null;
}

export async function listOrdersForCustomer(customerId: string): Promise<Order[]> {
  const result = await pool.query(
    'SELECT * FROM orders WHERE customer_id = $1 ORDER BY id',
    [customerId],
  );
  return result.rows.map(rowToOrder);
}

export async function listRecentOrders(limit: number): Promise<Order[]> {
  const result = await pool.query('SELECT * FROM orders ORDER BY id DESC LIMIT $1', [limit]);
  return result.rows.map(rowToOrder);
}

export async function cancelOrder(id: number): Promise<Order | null> {
  const result = await pool.query(
    `UPDATE orders SET status = 'cancelled' WHERE id = $1 AND status = 'pending' RETURNING *`,
    [id],
  );
  return result.rows.length ? rowToOrder(result.rows[0]) : null;
}
