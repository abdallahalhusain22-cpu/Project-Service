# analytics-service (Logine) – port 4012

Sales numbers, best sellers and the real-time feature **live admin dashboard** (Server-Sent Events).
The browser reaches it only through the API Gateway, at `/api/analytics/...`.

## Run locally

```powershell
cd analytics-service
npm install
copy .env.example .env      # then set INTERNAL_API_KEY and ANALYTICS_SERVICE_SECRET
npm run start:dev
```

Needs MongoDB. If `reviews-service` or `products-service` is down, only its box on the dashboard is empty.

## HTTP routes

| Method | Route | Who | Description |
|---|---|---|---|
| POST | `/analytics/events` | our services only | a new order, a paid order or a new review, 202 `{ saved }` |
| GET | `/analytics/best-sellers?limit=10` | anyone | most units sold first |
| GET | `/analytics/summary` | admin | all dashboard numbers, once |
| GET | `/analytics/stream` | admin | the same numbers, live (SSE) |
| GET | `/health` | anyone | service and MongoDB status |

`POST /analytics/events` also needs the header `x-service-secret`. What `orders-service` must send is in
[../docs/logine.md](../docs/logine.md), section 4.

## Demo data

```powershell
npm run simulate            # 5 demo orders, one every 2 seconds
npm run simulate -- clear   # deletes every demo order again
```

## Tests

```powershell
npm test
```

The building blocks, the database and the pages are in [../docs/logine.md](../docs/logine.md).
