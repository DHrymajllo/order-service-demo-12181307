import request from 'supertest';
import { buildApp } from '../src/app';
import { countOrdersFor, setupDb, teardownDb } from './helpers/db';

const app = buildApp();

const items = [
  { sku: 'MUG-01', quantity: 2, unitPriceCents: 1250 },
  { sku: 'TEA-GREEN', quantity: 1, unitPriceCents: 899 },
];

beforeAll(async () => {
  await setupDb();
});

afterAll(async () => {
  await teardownDb();
});

describe('orders API', () => {
  it('creates an order and computes the total', async () => {
    const res = await request(app).post('/orders').send({ customerId: 'c-100', items });
    expect(res.status).toBe(201);
    expect(res.body.totalCents).toBe(2 * 1250 + 899);
    expect(res.body.status).toBe('pending');
  });

  it('returns an existing order by id', async () => {
    const created = await request(app).post('/orders').send({ customerId: 'c-103', items });
    const res = await request(app).get(`/orders/${created.body.id}`);
    expect(res.status).toBe(200);
    expect(res.body.customerId).toBe('c-103');
  });

  it('returns 404 for an unknown order', async () => {
    const res = await request(app).get('/orders/999999');
    expect(res.status).toBe(404);
  });

  it('returns the same order for a retried request with the same Idempotency-Key', async () => {
    const first = await request(app)
      .post('/orders')
      .set('Idempotency-Key', 'retry-1')
      .send({ customerId: 'c-101', items });
    const second = await request(app)
      .post('/orders')
      .set('Idempotency-Key', 'retry-1')
      .send({ customerId: 'c-101', items });

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.id).toBe(first.body.id);
    expect(await countOrdersFor('c-101')).toBe(1);
  });

  it('creates one order when the client double-submits with the same Idempotency-Key', async () => {
    const send = () =>
      request(app)
        .post('/orders')
        .set('Idempotency-Key', 'double-submit-1')
        .send({ customerId: 'c-102', items });

    const [a, b] = await Promise.all([send(), send()]);

    expect(a.body.id).toBe(b.body.id);
    expect(await countOrdersFor('c-102')).toBe(1);
  });

  it('treats different Idempotency-Keys as different orders', async () => {
    await request(app).post('/orders').set('Idempotency-Key', 'k-a').send({ customerId: 'c-104', items });
    await request(app).post('/orders').set('Idempotency-Key', 'k-b').send({ customerId: 'c-104', items });
    expect(await countOrdersFor('c-104')).toBe(2);
  });

  it("lists a customer's orders in creation order", async () => {
    for (let i = 0; i < 3; i++) {
      await request(app).post('/orders').send({ customerId: 'c-200', items });
    }
    const res = await request(app).get('/orders').query({ customerId: 'c-200' });
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
    const ids = res.body.map((o: any) => o.id);
    expect([...ids].sort((x, y) => x - y)).toEqual(ids);
  });

  it('rejects a new order when the customer already has 20 pending orders', async () => {
    for (let i = 0; i < 20; i++) {
      await request(app).post('/orders').send({ customerId: 'c-400', items });
    }
    const res = await request(app).post('/orders').send({ customerId: 'c-400', items });
    expect(res.status).toBe(429);
  });

  it('lists every order created in this file, most recent first', async () => {
    // 1 + 1 + 1 (retry) + 1 (double submit) + 2 + 3 + 20 orders created above
    const res = await request(app).get('/orders').query({ limit: 100 });
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(29);
    expect(res.body[0].customerId).toBe('c-400');
  });
});
