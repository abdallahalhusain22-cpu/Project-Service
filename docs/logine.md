# Logine's part – Campus Shop

Logine Tarek, ID 243191. CS425 Service-Oriented Computing, team project.

This file describes one member's part: what each piece does, how it works and how to run it.

## 1. Summary

| Requirement | What covers it | Status |
|---|---|---|
| 2 NestJS microservices | `reviews-service` (4011), `analytics-service` (4012), each with its own MongoDB database and `/health` | Done |
| Real-time feature | Live admin dashboard (Server-Sent Events, in `analytics-service`) | Done |
| Next.js pages | Dashboard (CSR), Reviews (SSR), About the shop (SSG), Best sellers (ISR) | Done |
| NestJS building blocks | All 9 (section 6) | Done |
| Gateway routes | `/api/reviews` and `/api/analytics`, already in `services.config.ts` | Done |
| Real sales on the dashboard | `orders-service` must send its orders (section 4) | **Waiting for orders-service** |

## 2. How the pieces talk

```
Browser ──► API Gateway ──► reviews-service   :4011 ──► MongoDB campus_reviews   (reviews)
                │                │  asks products-service: does this product exist?
                │                │  tells analytics-service: new review
                │                ▼
                └─────────► analytics-service :4012 ──► MongoDB campus_analytics (events)
                                 ▲  asks reviews-service and products-service for their numbers
                                 │
                            orders-service tells it: new order, order paid
```

No service reads another service's database. `analytics-service` keeps its own list of events, and every sales number is calculated from it.

## 3. reviews-service (port 4011)

| Method | Route | Who | Answer |
|---|---|---|---|
| GET | `/reviews?productId=&page=&pageSize=` | Anyone | `{ items, total, page, pages }`, newest first |
| GET | `/reviews/stats` | Anyone | `{ count, average }` of all reviews |
| GET | `/reviews/summary` | Anyone | Average rating and count per product |
| GET | `/reviews/me` | Logged in | My reviews |
| POST | `/reviews` | Logged in | `{ productId, rating, comment? }` → 201 |
| PATCH | `/reviews/:id` | Author | `{ rating?, comment? }` |
| DELETE | `/reviews/:id` | Author or admin | 204 |
| GET | `/health` | Anyone | Service and MongoDB status |

"Anyone" still means through the gateway. Without the internal key the answer is 401.

- **One review per user per product.** A unique index in MongoDB enforces it, so even two clicks at the same moment save one review. The second gets 409.
- The user comes from the token and the product name comes from `products-service`, so the browser cannot fake either.
- If `analytics-service` is down, the review is still saved. The problem is only logged.

**Collection `reviews`:** `productId`, `productName`, `userId`, `userName`, `rating` (1 to 5), `comment`, `createdAt`, `updatedAt`.

## 4. analytics-service (port 4012)

| Method | Route | Who | Answer |
|---|---|---|---|
| POST | `/analytics/events` | Our services only | 202 `{ saved }` |
| GET | `/analytics/best-sellers?limit=10` | Anyone | `[{ id, name, price, unitsSold }]` |
| GET | `/analytics/summary` | Admin | All dashboard numbers, once |
| GET | `/analytics/stream` | Admin | The same numbers, live (SSE) |
| GET | `/health` | Anyone | Service and MongoDB status |

**Collection `events`:** `eventId` (unique), `type` (`order.created`, `order.paid`, `review.created`), the order or review fields, `createdAt`.

- **Only paid orders count** as revenue and as best sellers.
- **A sale is never counted twice.** The sender chooses the `eventId` (for example `order.paid-<orderId>`), so a retry is recognised and ignored.
- **Nobody can send fake sales.** The gateway adds `x-api-key` to every request, even a guest's, so that key does not prove that the caller is one of our services. `POST /analytics/events` also needs `x-service-secret` (`ANALYTICS_SERVICE_SECRET`), which never leaves the backend.

### What orders-service must add (Tohamy)

Until this is added, real orders do not show on the dashboard or in the best sellers. It was tested on a copy of `orders-service`.

**1.** New file `orders-service/src/common/analytics.client.ts`:

```ts
import { Logger } from '@nestjs/common';
import type { OrderDocument } from '../orders/order.schema';

const logger = new Logger('AnalyticsClient');

// Tells analytics-service about an order, so the dashboard and the best sellers update.
// The order is already saved at this point, so a problem here is only logged.
export async function sendOrderEvent(type: 'order.created' | 'order.paid', order: OrderDocument) {
  const url = process.env.ANALYTICS_SERVICE_URL ?? 'http://localhost:4012';
  const id = String(order._id);
  try {
    const res = await fetch(`${url}/analytics/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.INTERNAL_API_KEY ?? '',
        'x-service-secret': process.env.ANALYTICS_SERVICE_SECRET ?? '',
      },
      body: JSON.stringify({
        eventId: `${type}-${id}`,
        type,
        orderId: id,
        amount: order.totalPrice,
        items: order.items.map(({ productId, name, price, quantity }) => ({ productId, name, price, quantity })),
      }),
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) logger.warn(`analytics-service answered ${res.status}`);
  } catch (err) {
    logger.warn(`analytics-service is unavailable: ${String(err)}`);
  }
}
```

**2.** In `orders.service.ts`, import it and call it in two places:

```ts
// create(): keep the new order in a variable instead of returning it directly
const order = await this.orderModel.create({ /* same fields as now */ });
void sendOrderEvent('order.created', order);
return order;

// markAsPaid(): just before the last "return order;"
void sendOrderEvent('order.paid', order);
```

**3.** In its `.env`: `ANALYTICS_SERVICE_URL` and `ANALYTICS_SERVICE_SECRET` (same value as `analytics-service`).

### Real-time feature: live admin dashboard

1. The dashboard asks `/analytics/summary` once. The answer tells a guest (401) from a customer (403), which an `EventSource` cannot do.
2. It opens `/analytics/stream` through the gateway. The stream sends all the numbers at once.
3. When an event is saved, [analytics.service.ts](../analytics-service/src/analytics/analytics.service.ts) wakes up every open dashboard and sends new numbers. Many events in the same moment become one update, and a slow service makes the updates slower but never stops them.
4. Every 25 seconds the numbers are sent again. This brings in stock changes and keeps hosts from closing a quiet connection.
5. If the connection drops, the page keeps the last numbers, says so, and connects again by itself.

If `reviews-service` or `products-service` is down, only its own box shows "Unavailable".

**Why SSE and not WebSocket:** the data goes one way only, from the server to the admin. SSE is plain HTTP, so the gateway forwards it like any other route and the browser reconnects by itself.

## 5. Frontend

| Page | Rendering | Why |
|---|---|---|
| `/admin/dashboard` | **CSR** | Private numbers that change while you look at them |
| `/reviews` | **SSR** | A new review shows right away, and each visitor gets Edit and Delete on their own reviews |
| `/about-shop` | **SSG** | Never changes, so it is built once |
| `/best-sellers` | **ISR**, 60 s | Same list for everyone and can be a minute old |

`next build` shows the types: `○` for `/admin/dashboard` and `/about-shop`, `ƒ` for `/reviews`, and `1m` for `/best-sellers`.

If the services are not running during `next build`, `/best-sellers` starts with an error message and fixes itself after the first minute.

## 6. NestJS building blocks

| Block | reviews-service | analytics-service |
|---|---|---|
| Module | `reviews.module.ts` | `analytics.module.ts` |
| Controller | `reviews.controller.ts` | `analytics.controller.ts` |
| Service | `reviews.service.ts`, `products.client.ts`, `analytics.client.ts` | `analytics.service.ts`, `shop.client.ts` |
| DTO | `create-review.dto.ts`, `update-review.dto.ts`, `list-reviews.dto.ts` | `create-event.dto.ts`, `best-sellers.dto.ts` |
| Pipe | Global `ValidationPipe`, and `object-id.pipe.ts` (a bad id gives 400) | Global `ValidationPipe` |
| Guard | `GatewayGuard`, `LoggedInGuard` | `GatewayGuard`, `AdminGuard`, `ServiceGuard` |
| Middleware | `logger.middleware.ts`, logs each request | Same |
| Interceptor | `response-time.interceptor.ts`, adds `X-Response-Time` | Same |
| Exception filter | `all-exceptions.filter.ts`, second review gives 409, hides internal errors | Hides internal errors |

## 7. Run it locally

Needs Node.js 22+ and MongoDB on port 27017.

In `reviews-service` and `analytics-service`, run `npm install`, copy `.env.example` to `.env`, then set the secrets:

| Variable | Value |
|---|---|
| `INTERNAL_API_KEY` | The same as in the API Gateway |
| `ANALYTICS_SERVICE_SECRET` | Any long random string, the same in both services (and in `orders-service`) |

```powershell
cd reviews-service;   npm run start:dev
cd analytics-service; npm run start:dev
```

Also run the gateway, `auth-service`, `products-service` and the frontend. To see the dashboard, register with an email that is in `ADMIN_EMAILS` (in `auth-service`), then open `/admin/dashboard`.

### Show the live dashboard without real orders

```powershell
cd analytics-service
npm run simulate            # 5 demo orders, one every 2 seconds
npm run simulate -- clear   # deletes every demo order again
```

These are demo data. Their ids start with `demo-`, so clearing never touches real sales. Clear them before you use the real numbers.

## 8. Tests

| What | Result |
|---|---|
| `reviews-service` unit tests (`npm test`) | 11 passed |
| `analytics-service` unit tests (`npm test`) | 10 passed |
| Both services through the gateway with a real MongoDB: permissions, validation, double clicks, live stream | 42 passed |
| Wrong input, fake headers, 30 dashboards at once, other services not answering | 52 passed |
| The four pages, also with wrong page numbers in the address | 13 passed |
| Browser: add, edit and delete a review, dashboard updating live, connection lost and back | Worked |

Everything except `npm test` was run with local scripts that are not in the repository.

## 9. Known limits

- "Something new was saved" is sent inside one running copy of `analytics-service`. With several copies, a dashboard connected to another copy updates within 25 seconds and not at once. A shared broker such as Redis would fix that.
- Any customer with an account can review a product. The service does not check that they bought it.
- Deleting a review removes it from the averages, but its line stays in "Latest activity".
