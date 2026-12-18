import request from 'supertest';
import { buildApp } from '../src/app';
import { teardownDb } from './helpers/db';

const app = buildApp();

afterAll(async () => {
  await teardownDb();
});

describe('POST /orders validation', () => {
  it('requires a customerId', async () => {
    const res = await request(app)
      .post('/orders')
      .send({ items: [{ sku: 'A', quantity: 1, unitPriceCents: 100 }] });
    expect(res.status).toBe(400);
  });

  it('rejects an empty item list', async () => {
    const res = await request(app).post('/orders').send({ customerId: 'c-500', items: [] });
    expect(res.status).toBe(400);
  });

  it('rejects a non-integer quantity', async () => {
    const res = await request(app)
      .post('/orders')
      .send({ customerId: 'c-500', items: [{ sku: 'A', quantity: 1.5, unitPriceCents: 100 }] });
    expect(res.status).toBe(400);
  });
});
