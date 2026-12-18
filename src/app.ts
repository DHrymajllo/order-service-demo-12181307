import express, { NextFunction, Request, Response } from 'express';
import {
  cancelOrder,
  createOrder,
  getOrder,
  listOrdersForCustomer,
  listRecentOrders,
  recordEvent,
  TooManyPendingOrdersError,
  validateItems,
} from './orders';

export function buildApp() {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/orders', async (req, res, next) => {
    try {
      const { customerId, items } = req.body ?? {};
      if (typeof customerId !== 'string' || customerId.length === 0) {
        return res.status(400).json({ error: 'customerId is required' });
      }
      if (!validateItems(items)) {
        return res.status(400).json({ error: 'items must be a non-empty list of valid items' });
      }
      const idempotencyKey = req.header('Idempotency-Key') ?? undefined;
      const { order, created } = await createOrder({ customerId, items, idempotencyKey });
      res.status(created ? 201 : 200).json(order);
      if (created) {
        recordEvent(order.id, 'created').catch((err) => console.error('order event failed', err));
      }
    } catch (err) {
      if (err instanceof TooManyPendingOrdersError) {
        return res.status(429).json({ error: err.message });
      }
      next(err);
    }
  });

  app.get('/orders', async (req, res, next) => {
    try {
      const customerId = req.query.customerId;
      if (typeof customerId === 'string') {
        return res.json(await listOrdersForCustomer(customerId));
      }
      const limit = Math.min(Number(req.query.limit ?? 20) || 20, 100);
      res.json(await listRecentOrders(limit));
    } catch (err) {
      next(err);
    }
  });

  app.get('/orders/:id', async (req, res, next) => {
    try {
      const order = await getOrder(Number(req.params.id));
      if (!order) return res.status(404).json({ error: 'order not found' });
      res.json(order);
    } catch (err) {
      next(err);
    }
  });

  app.post('/orders/:id/cancel', async (req, res, next) => {
    try {
      const order = await cancelOrder(Number(req.params.id));
      if (!order) return res.status(409).json({ error: 'order not found or not pending' });
      res.json(order);
      recordEvent(order.id, 'cancelled').catch((err) => console.error('order event failed', err));
    } catch (err) {
      next(err);
    }
  });

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'internal error' });
  });

  return app;
}
