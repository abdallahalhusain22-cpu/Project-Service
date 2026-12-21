# Tohamy's part – Campus Shop

CS425 Service-Oriented Computing, team project.

This file describes the **Products** (with Categories and live stock SSE) and **Orders** (with Cart) microservices and their Next.js pages.

## 1. Summary

| Requirement | What covers it | Status |
|---|---|---|
| 2 NestJS microservices | `products-service` (4003), `orders-service` (4006), each with its own MongoDB database and `/health` | Done |
| Real-time feature | Live stock count over SSE (`GET /api/products/stock/stream`) | Done |
| Next.js pages | Cart (CSR), My orders (SSR), Categories (SSG), Product details (ISR), plus Products, Search, Admin Add Product | Done |
| NestJS building blocks | All 9, in both services (section 6) | Done |
| Deployment | Online deployment on Railway + MongoDB Atlas (`products-service`, `orders-service`) | Done |

## 2. Architecture

```
Browser (Next.js :3000)
   |  HTTP /api/products, /api/categories, /api/cart, /api/orders   SSE /api/products/stock/stream
   v
API Gateway :4000      checks JWT, adds x-api-key and x-user-*
   |
   +--> products-service :4003 --> MongoDB campus_products (products, categories)
   +--> orders-service   :4006 --> MongoDB campus_orders   (orders and cart)
            |
            +--> HTTP GET  products-service /products/:id       (reads live prices)
            +--> HTTP POST analytics-service /analytics/events  (order.created, order.paid)
            <--  HTTP GET/PATCH payments-service /orders/internal/:id(/paid)
```

- Neither service reads another service's database.
- `orders-service` fetches live product prices from `products-service` over HTTP using `x-api-key`.
- `payments-service` verifies order ownership and total price via `GET /orders/internal/:id` and marks orders paid via `PATCH /orders/internal/:id/paid`, both protected by `INTERNAL_API_KEY` + `ORDERS_SERVICE_SECRET` (`x-service-secret`).

## 3. products-service (port 4003)

| Method | Route | Who | Job |
|---|---|---|---|
| GET | `/products` | Anyone (via gateway) | List all products |
| GET | `/products/:id` | Anyone (via gateway) | One product by id |
| GET (SSE) | `/products/stock/stream` | Anyone (via gateway) | Live stock count updates |
| POST | `/products` | Admin | Create a product |
| PATCH | `/products/:id` | Admin | Edit a product |
| PATCH | `/products/:id/stock` | Admin | Update stock and push SSE event |
| DELETE | `/products/:id` | Admin | Delete a product |
| GET | `/categories` | Anyone (via gateway) | List all categories |
| POST / PATCH / DELETE | `/categories` | Admin | Manage categories |
| GET | `/health` | Anyone | Service health check |

### Real-time feature: Live stock count (SSE)

When an admin creates a product or updates stock (`PATCH /products/:id/stock`), `ProductsService` emits `{ productId, name, stock }` on an RxJS `Subject` streamed by `@Sse('stock/stream')`. The product details page (`/products/[id]`) subscribes through `openStream('/products/stock/stream')` and updates the displayed stock immediately.

## 4. orders-service (port 4006)

| Method | Route | Who | Job |
|---|---|---|---|
| GET | `/cart/:userId` | Logged-in owner | Read current cart (`status: 'cart'`) |
| POST | `/cart/:userId` | Logged-in owner | Add item to cart using live product price |
| DELETE | `/cart/:userId` | Logged-in owner | Clear cart only (never deletes pending orders) |
| POST | `/orders` | Logged-in user | Create pending order and emit `order.created` to analytics |
| GET | `/orders` | Logged-in user | List own orders (excludes carts) |
| GET | `/orders/:id` | Logged-in owner | Get one order |
| GET | `/orders/internal/:id` | Payments service (`x-api-key` + `x-service-secret`) | Verify order owner and total before payment |
| PATCH | `/orders/internal/:id/paid` | Payments service (`x-api-key` + `x-service-secret`) | Mark order paid and emit `order.paid` to analytics |
| GET | `/health` | Anyone | Service health check |

Cart documents use `status: 'cart'`, separate from real orders (`status: 'pending'` / `'paid'`), so clearing the cart never removes unpaid orders.

## 5. Frontend pages

| Page | Rendering | Why |
|---|---|---|
| `/cart` | **CSR** | Interactive shopping cart (add/clear/place order) using the logged-in user's token |
| `/orders` | **SSR** | Per-user order history rendered on each request with server token and Pay Now links |
| `/categories` | **SSG** | Store categories rarely change, so the page is statically generated |
| `/products/[id]` | **ISR**, 60 s | Product details cached for 60 s with live stock SSE badge on top |
| `/products`, `/search`, `/admin/products/new` | SSR / CSR | Store browsing, search with Add to Cart, and admin product creation |

## 6. NestJS building blocks

| Block | products-service | orders-service |
|---|---|---|
| Module | `products.module.ts`, `categories.module.ts` | `orders.module.ts`, `cart.module.ts` |
| Controller | `products.controller.ts`, `categories.controller.ts` | `orders.controller.ts`, `internal-orders.controller.ts`, `cart.controller.ts` |
| Service | `products.service.ts`, `categories.service.ts` | `orders.service.ts`, `cart.service.ts`, `analytics.client.ts` |
| DTO | `product.dto.ts`, `category.dto.ts` | `create-order.dto.ts`, `add-to-cart.dto.ts` |
| Pipe | Global `ValidationPipe` | `CreateOrderValidationPipe`, `AddToCartValidationPipe` |
| Guard | `GatewayGuard`, `AdminGuard` | `LoggedInGuard` + `InternalOrdersController` service secret check |
| Middleware | `RequestLoggerMiddleware` | `RequestLoggerMiddleware` |
| Interceptor | `ResponseTimeInterceptor` | `ResponseTimeInterceptor` |
| Exception filter | `AllExceptionsFilter` | `AllExceptionsFilter` |

## 7. Run locally

Copy `.env.example` to `.env` in both `products-service` and `orders-service`, set `INTERNAL_API_KEY` (same as `api-gateway`), `ORDERS_SERVICE_SECRET` (same as `payments-service`), and `ANALYTICS_SERVICE_SECRET` (same as `analytics-service`), then run:

```powershell
cd products-service; npm install; npm run start:dev
cd orders-service;   npm install; npm run start:dev
```
