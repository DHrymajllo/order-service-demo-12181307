import request from 'supertest';
import { buildApp } from '../src/app';
import { setupDb, teardownDb } from './helpers/db';

const app = buildApp();

const items = [{ sku: 'CUP-ESPRESSO', quantity: 4, unitPriceCents: 700 }];

beforeAll(async () => {
  await setupDb();
});

afterAll(async () => {
  await teardownDb();
});

describe('POST /orders/:id/cancel', () => {
  it('cancels a pending order', async () => {
    const created = await request(app).post('/orders').send({ customerId: 'c-300', items });
    const res = await request(app).post(`/orders/${created.body.id}/cancel`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('cancelled');
  });

  it('refuses to cancel an order twice', async () => {
    const created = await request(app).post('/orders').send({ customerId: 'c-301', items });
    await request(app).post(`/orders/${created.body.id}/cancel`);
    const again = await request(app).post(`/orders/${created.body.id}/cancel`);
    expect(again.status).toBe(409);
  });
});
