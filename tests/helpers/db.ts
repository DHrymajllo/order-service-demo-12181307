import { closePool, pool } from '../../src/db';

/** Starts the file from an empty orders table in this worker's schema. */
export async function setupDb(): Promise<void> {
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
