import { migrate } from '../../scripts/migrate';
import { closePool, pool } from '../../src/db';

const url = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/orders_test';

/** Brings the test database up to date and starts the file from an empty orders table. */
export async function setupDb(): Promise<void> {
  await migrate(url);
  await pool.query('TRUNCATE orders RESTART IDENTITY');
}

export async function countOrdersFor(customerId: string): Promise<number> {
  const r = await pool.query('SELECT count(*)::int AS n FROM orders WHERE customer_id = $1', [
    customerId,
  ]);
  return r.rows[0].n;
}

export async function teardownDb(): Promise<void> {
  await closePool();
}
