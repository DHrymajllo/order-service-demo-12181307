import { Pool } from 'pg';

const connectionString =
  process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/orders_test';

export const pool = new Pool({
  connectionString,
  max: 10,
});

export async function closePool(): Promise<void> {
  await pool.end();
}
