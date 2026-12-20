# reviews-service (Logine) – port 4011

Product ratings and comments, one review per user per product.
The browser reaches it only through the API Gateway, at `/api/reviews/...`.

## Run locally

```powershell
cd reviews-service
npm install
copy .env.example .env      # then set INTERNAL_API_KEY and ANALYTICS_SERVICE_SECRET
npm run start:dev
```

Needs MongoDB, and `products-service` to add a review.

## HTTP routes

| Method | Route | Who | Description |
|---|---|---|---|
| GET | `/reviews?productId=&page=&pageSize=` | anyone | newest first, `{ items, total, page, pages }` |
| GET | `/reviews/stats` | anyone | `{ count, average }` of all reviews |
| GET | `/reviews/summary` | anyone | average rating per product |
| GET | `/reviews/me` | logged in | my reviews |
| POST | `/reviews` | logged in | `{ productId, rating, comment? }`, a second review of the same product gets 409 |
| PATCH | `/reviews/:id` | author | `{ rating?, comment? }` |
| DELETE | `/reviews/:id` | author or admin | 204 |
| GET | `/health` | anyone | service and MongoDB status |

A request without the gateway's `x-api-key` gets **401** (except `/health`).

## Tests

```powershell
npm test
```

The building blocks, the database and the pages are in [../docs/logine.md](../docs/logine.md).
