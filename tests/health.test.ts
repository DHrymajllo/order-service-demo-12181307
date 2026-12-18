import request from 'supertest';
import { buildApp } from '../src/app';

describe('GET /health', () => {
  it('reports ok', async () => {
    const res = await request(buildApp()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});
