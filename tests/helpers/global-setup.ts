import { Client } from 'pg';
import { migrate } from '../../scripts/migrate';

// More than any --maxWorkers we use, so every worker finds its schema.
const MAX_WORKERS = 8;

export default async function globalSetup() {
  const base = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/orders_test';
  const client = new Client({ connectionString: base });
  await client.connect();
  for (let i = 1; i <= MAX_WORKERS; i++) {
    await client.query(`DROP SCHEMA IF EXISTS w${i} CASCADE`);
    await client.query(`CREATE SCHEMA w${i}`);
  }
  await client.end();
  for (let i = 1; i <= MAX_WORKERS; i++) {
    await migrate(`${base}?options=${encodeURIComponent(`-c search_path=w${i}`)}`);
  }
}
