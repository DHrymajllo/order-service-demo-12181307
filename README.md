# order-service

Order intake API for the shop backend (Express + PostgreSQL).

## Endpoints

| Method | Path | Notes |
|---|---|---|
| GET | `/health` | liveness |
| POST | `/orders` | body `{ customerId, items[] }`; optional `Idempotency-Key` header |
| GET | `/orders?customerId=…` | orders of one customer |
| GET | `/orders?limit=…` | most recent orders |
| GET | `/orders/:id` | one order |
| POST | `/orders/:id/cancel` | pending → cancelled |

## Local development

```bash
cp .env.example .env
npm ci
npm run migrate
npm run dev
```

## Tests

Integration tests run against a real PostgreSQL database given by `DATABASE_URL`.
Each test file migrates the database and empties the `orders` table before it starts.

```bash
npm test
```

### Known issue: red CI on slow GitHub runners

CI sometimes goes red on GitHub's slow runners even though the suite passes locally
every time. If a run fails, use **Re-run failed jobs**; it is usually green on the second try.
