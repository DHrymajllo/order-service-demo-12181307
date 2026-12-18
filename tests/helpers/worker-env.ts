// Runs in every Jest worker before the test file loads: point the app at this worker's own schema.
const base = process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/orders_test';
const schema = `w${process.env.JEST_WORKER_ID ?? '1'}`;
const separator = base.includes('?') ? '&' : '?';
process.env.DATABASE_URL = `${base}${separator}options=${encodeURIComponent(`-c search_path=${schema}`)}`;
