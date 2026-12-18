import request from 'supertest';
import { buildApp } from '../src/app';
import { countOrdersFor, setupDb, teardownDb } from './helpers/db';

const app = buildApp();

const items = [{ sku: 'BEANS-1KG', quantity: 1, unitPriceCents: 4590 }];

beforeAll(async () => {
  await setupDb();
});

afterAll(async () => {
  await teardownDb();
});

it('creates exactly one order for 10 concurrent requests with the same Idempotency-Key', async () => {
  // Open the pool's connections first, like a server that is already under load.
  await Promise.all(
    Array.from({ length: 10 }, () => request(app).get('/orders').query({ customerId: 'warm-up' })),
  );

  const send = () =>
    request(app)
      .post('/orders')
      .set('Idempotency-Key', 'burst-1')
      .send({ customerId: 'c-600', items });

  const responses = await Promise.all(Array.from({ length: 10 }, send));

  expect(new Set(responses.map((r) => r.body.id)).size).toBe(1);
  expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
  expect(await countOrdersFor('c-600')).toBe(1);
});
