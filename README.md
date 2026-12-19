# Project-Service

CS425 Service-Oriented System, team project. **Campus Shop** is an online store for the university, built as NestJS microservices behind one API Gateway, with a Next.js frontend.

**Deadline:** Friday 25 December 2026, 11:59 PM (submit the project name and GitHub link on Moodle).

## Architecture

```
Browser
   |
Next.js frontend            (frontend/)
   |   HTTP / WebSocket / SSE
API Gateway  :4000          (api-gateway/)  <- the only URL the frontend calls
   |
auth | users | products | orders | payments
notifications | chat | support | reviews | analytics
   |
MongoDB Atlas               (one database per service)
```

Rules:
- The frontend calls **only** the API Gateway. It never calls a service directly.
- A service never reads another service's database. It asks that service over HTTP or TCP.
- Every service has its own `package.json`, `.env`, port, database and `/health` route.

## Team and responsibilities

Every member owns at least **2 NestJS microservices**, **1 real-time feature** that no teammate has, and **Next.js pages using CSR, SSR, SSG and ISR**.

| Member | Microservices | Real-time feature | Next.js pages (CSR / SSR / SSG / ISR) |
|---|---|---|---|
| Abdallah | `auth-service`, `users-service`, API Gateway base | Who is online now (WebSocket) | Login, Register / Profile / About / Users list |
| Tohamy | `products-service` (with categories), `orders-service` (with cart) | Live stock count (SSE) | Cart (CSR) / My orders (SSR) / Categories (SSG) / Product details (ISR). Optional: Search, Admin add product |
| Mazen | `payments-service` (webhook), `notifications-service` | Live notifications bell (WebSocket) | Checkout / Notifications / Payment methods / Payment history |
| Yahia | `chat-service`, `support-service` | Live support chat with rooms and "typing..." (WebSocket) | Chat / My tickets / FAQ / Solved tickets |
| Logine | `reviews-service`, `analytics-service` | Live admin dashboard (SSE or Redis broker) | Dashboard / Reviews / About the shop / Best sellers |

Team of 5, so 10 services. After Hala left the team, her part moved to Tohamy:
- **Cart** is a module inside `orders-service` (a cart is an order that is not paid yet).
- **Categories** is a module inside `products-service`.
- Live order tracking, Shipping policy and Order details were dropped. Tohamy keeps Live stock count as his real-time feature.

Swap parts inside the team only if everyone agrees, then update this table.

## Ports (local)

| App | Port | App | Port |
|---|---|---|---|
| frontend | 3000 | payments-service | 4007 |
| api-gateway | 4000 | notifications-service | 4008 |
| auth-service | 4001 | chat-service | 4009 |
| users-service | 4002 | support-service | 4010 |
| products-service | 4003 | reviews-service | 4011 |
| orders-service | 4006 | analytics-service | 4012 |

## Repository structure

Each folder is its own app, and each one is deployed as a separate project.

```
project-service/
├── frontend/              Next.js (shared, each member adds their own pages)
├── api-gateway/           NestJS (shared, each member adds their own routes)
├── auth-service/          Abdallah
├── users-service/         Abdallah
├── products-service/      Tohamy (products + categories)
├── orders-service/        Tohamy (orders + cart)
├── payments-service/      Mazen
├── notifications-service/ Mazen
├── chat-service/          Yahia
├── support-service/       Yahia
├── reviews-service/       Logine
├── analytics-service/     Logine
└── docs/                  one documentation file per member
```

Create your service with `nest new <service-name>` in the repository root.

## How we work with Git

Individual GitHub contribution is graded. **A member with no visible commits cannot receive marks.**

1. Never push directly to `main`.
2. Create your own branch: `git switch -c <your-name>/<feature>`, for example `hala/orders-service`.
3. Commit small steps with clear messages: `git add .` then `git commit -m "orders: add create order endpoint"`.
4. Push your branch: `git push -u origin <branch-name>`.
5. Open a **Pull Request** on GitHub to `main`. Ask a teammate to look at it, then merge.
6. Before starting new work, update your copy: `git switch main` then `git pull`.
7. Commit from your own laptop and your own GitHub account. Check that `git config user.email` is the email on your GitHub account.
8. Never commit `.env` files. Commit a `.env.example` with the variable names only.

## Each member's checklist

- [ ] 2 NestJS microservices, each with its own MongoDB database and `/health`
- [ ] NestJS building blocks: Module, Controller, Service (provider), DTO, Middleware, Guard, Pipe, Interceptor, Exception Filter
- [ ] Routes added to the API Gateway
- [ ] One real-time feature, different from every teammate's
- [ ] Next.js pages using CSR, SSR, SSG and ISR
- [ ] Services and pages deployed online
- [ ] Documentation of your own work in `docs/<your-name>.md`
- [ ] Your own commits on GitHub

## Deployment notes

- Frontend and HTTP services can go on Vercel: one Vercel project per folder, with Root Directory set to that folder.
- Services that use **WebSockets need an always-on host** (for example Render or Railway). Vercel Functions close the connection.
- Data must live in MongoDB Atlas, not in memory. Serverless instances lose in-memory data.
- Every service listens on `process.env.PORT` and `0.0.0.0`.
- After changing an environment variable, redeploy.
