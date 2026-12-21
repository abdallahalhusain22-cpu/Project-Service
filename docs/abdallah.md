# Abdallah's part – Campus Shop

Abdallah Alhusain Kamal, ID 248931. CS425 Service-Oriented Computing, team project.

This file describes one member's part: what each piece does, how it works and how to run it.

## 1. Summary

| Requirement | What covers it | Status |
|---|---|---|
| 2 NestJS microservices | `auth-service` (4001), `users-service` (4002), each with its own MongoDB database and `/health` | Done |
| API Gateway | `api-gateway` (4000): routing, WebSocket and SSE forwarding, JWT check | Done |
| Real-time feature | Who is online now (WebSocket, in `users-service`) | Done |
| Next.js pages | Login and Register (CSR), Profile (SSR), About (SSG), Users (ISR) | Done |
| NestJS building blocks | All 9, in both services (section 7) | Done |
| Shared frontend base | API, socket and login helpers, menu, services status page | Done |
| Deployment | Frontend (Vercel), gateway and services (Railway), MongoDB Atlas | Done |

Merged pull requests: #2 gateway, #3 WebSocket and SSE forwarding, #4 frontend base, #6 auth, #7 new team split, #8 users.

## 2. Architecture

```
Browser (Next.js :3000)
   |  HTTP /api/<service>   WebSocket /ws/<service>/socket.io   SSE
   v
API Gateway :4000      checks the JWT, then adds x-user-* and x-api-key
   |
   +--> auth-service  :4001 --> MongoDB campus_auth   (users)
   +--> users-service :4002 --> MongoDB campus_users  (profiles)
   +--> the other members' services
```

- The browser knows one address only, the gateway.
- A service never reads another service's database. `users-service` learns the name and email from the headers the gateway sends.

## 3. API Gateway (port 4000)

### Routing

`/api/<service>/...` goes to `<service url>/<service>/...`. For example, `GET /api/users/me` goes to `http://localhost:4002/users/me`.

| File | Job |
|---|---|
| [services.config.ts](../api-gateway/src/services.config.ts) | List of services and their URLs. `/api/categories` goes to products-service, `/api/cart` to orders-service |
| [proxy.controller.ts](../api-gateway/src/proxy/proxy.controller.ts) | Catches every `/api/...` request and finds the service |
| [proxy.service.ts](../api-gateway/src/proxy/proxy.service.ts) | Forwards the request and streams the answer back |
| [ws-proxy.ts](../api-gateway/src/realtime/ws-proxy.ts) | Forwards Socket.IO connections |
| [gateway-auth.ts](../api-gateway/src/auth/gateway-auth.ts) | Checks the JWT and builds the internal headers |
| [health.controller.ts](../api-gateway/src/health/health.controller.ts) | `/health`, and `/health/services` to see which services are up |

| Case | Answer |
|---|---|
| Unknown service name | 404 |
| Service is down | 502 |
| Service does not start answering in time (`PROXY_TIMEOUT_MS`) | 504 |
| Bad or expired token | 401, the service is not called |

The body is forwarded as raw bytes, so a signed webhook would keep a valid signature.

### WebSocket and SSE

- **SSE** is a normal HTTP answer that stays open. The gateway streams it and stops the timeout once the service starts answering.
- **WebSocket** starts as an HTTP request with an `Upgrade` header. The gateway catches the `upgrade` event and passes the connection to the service with `http-proxy`.

### Authentication

1. The browser sends `Authorization: Bearer <token>`. SSE and Socket.IO send `?token=` in the URL, because `EventSource` and browser WebSockets cannot set that header.
2. The gateway removes any `x-api-key` or `x-user-*` header sent by the browser, so nobody can pretend to be another user.
3. It verifies the token with `JWT_SECRET`.
4. It forwards `x-user-id`, `x-user-email`, `x-user-name` and `x-user-role`, plus `x-api-key` with the `INTERNAL_API_KEY` value.

A request with no token is forwarded as a guest, and each service decides whether login is required. The guide for the team is in [auth.md](auth.md).

## 4. auth-service (port 4001)

| Method | Route | Body | Answer |
|---|---|---|---|
| POST | `/auth/register` | `{ name, email, password }` | 201 `{ user, accessToken, expiresIn }` |
| POST | `/auth/login` | `{ email, password }` | 200 `{ user, accessToken, expiresIn }` |
| GET | `/auth/me` | Bearer token | 200, the user |
| GET | `/health` | – | Service and MongoDB status |

- The password is saved as a **bcrypt** hash and never returned.
- The JWT holds the user's id, email, name and role. It is signed with HS256 and lasts 1 day by default.
- A wrong password and an unknown email give the same 401 message, so the answer does not show which emails exist.
- An email that is already used gives 409.
- Emails listed in `ADMIN_EMAILS` get the `admin` role when they register.

**Collection `users`:** `name`, `email` (unique), `passwordHash`, `role`, `createdAt`, `updatedAt`.

## 5. users-service (port 4002)

| Method | Route | Who | Answer |
|---|---|---|---|
| GET | `/users` | Anyone | Members, without email or phone |
| GET | `/users/me` | Logged in | My profile, created on the first visit |
| PATCH | `/users/me` | Logged in | Updates `phone`, `faculty`, `bio` |
| GET | `/users/online` | Anyone | Who is online now |
| GET | `/users/:userId` | Anyone | One public profile |
| GET | `/health` | Anyone | Service and MongoDB status |

"Anyone" still means through the gateway. Every `/users` route answers 401 if the internal key is missing.

**Collection `profiles`:** `userId` (unique), `name`, `email`, `role`, `phone`, `faculty`, `bio`, `lastSeenAt`, `createdAt`, `updatedAt`.

### Real-time feature: who is online now

1. The page opens a socket to the `/online` namespace through the gateway.
2. [online.service.ts](../users-service/src/online/online.service.ts) keeps a map: user id → name and a set of open sockets.
3. The first socket of a user means "came online". Closing the last one means "went offline", so closing one of two tabs changes nothing.
4. On each change, [online.gateway.ts](../users-service/src/online/online.gateway.ts) sends `online` with `{ count, users }` to everyone.

Guests can see the list but are not counted. **Why WebSocket:** the open connection itself tells the server that the user is here, and its closing tells it that they left.

## 6. Frontend

| Page | Rendering | Why |
|---|---|---|
| `/login`, `/register` | **CSR** | Forms that react to the user in the browser |
| `/profile` | **SSR** | Different for every user, so it is built on each request. The server reads the token from a cookie |
| `/users` | **ISR**, 60 s | Same list for everyone and can be a minute old. The online status on top is live |
| `/about` | **SSG** | Never changes, so it is built once |

Helpers the whole team uses:

| File | Job |
|---|---|
| [lib/api.ts](../frontend/lib/api.ts) | `api('/users')` calls the gateway and throws `ApiError` on failure |
| [lib/auth.ts](../frontend/lib/auth.ts) | Login, register, logout and `getToken()` in the browser |
| [lib/auth-server.ts](../frontend/lib/auth-server.ts) | `getServerToken()` and `getServerUser()` for SSR pages |
| [lib/socket.ts](../frontend/lib/socket.ts) | `connectSocket()` and `openStream()`, with the token added |
| [lib/use-online.ts](../frontend/lib/use-online.ts) | `useOnline()`, one shared socket for the whole page |

## 7. NestJS building blocks

| Block | auth-service | users-service |
|---|---|---|
| Module | `auth.module.ts` | `users.module.ts` |
| Controller | `auth.controller.ts` | `users.controller.ts` |
| Service | `auth.service.ts` | `users.service.ts`, `online.service.ts` |
| DTO | `register.dto.ts`, `login.dto.ts` | `update-profile.dto.ts` |
| Pipe | Global `ValidationPipe`, wrong body gives 400 | Same |
| Guard | `jwt-auth.guard.ts`, needs a valid token | `GatewayGuard`, `LoggedInGuard` |
| Middleware | `logger.middleware.ts`, logs each request | Same |
| Interceptor | `no-store.interceptor.ts`, stops caching of tokens | `response-time.interceptor.ts`, adds `X-Response-Time` |
| Exception filter | `mongo-duplicate.filter.ts`, used email gives 409 | `all-exceptions.filter.ts`, hides internal errors |

## 8. Run it locally

Needs Node.js 22+ and MongoDB on port 27017. With Docker, the first time only:

```powershell
docker run -d --name campus-mongo -p 27017:27017 -v campus-mongo-data:/data/db mongo:8
```

After that, `docker start campus-mongo`. Any MongoDB already running on port 27017 works too.

In `auth-service`, `users-service` and `api-gateway`, run `npm install` and copy `.env.example` to `.env`. In `frontend`, copy it to `.env.local`. Then set the secrets:

| Variable | Needed in |
|---|---|
| `JWT_SECRET` | `auth-service` and `api-gateway`, same value |
| `INTERNAL_API_KEY` | `api-gateway` and every service behind it except `auth-service`, same value |

Start each one in its own terminal:

```powershell
cd auth-service;  npm run start:dev
cd users-service; npm run start:dev
cd api-gateway;   npm run start:dev
cd frontend;      npm run dev
```

Open http://localhost:3000. The home page shows which services are up. To see the online feature, log in with a second account in a private window and watch the number in the top bar change.

## 9. Tests

| What | Result |
|---|---|
| `auth-service` unit tests (`npm test`) | 4 passed |
| `users-service` unit tests (`npm test`) | 6 passed |
| Login and token checks through the gateway, HTTP and WebSocket | 24 passed |
| Profiles and online status through the gateway | 23 passed |
| Browser: register, login, logout, edit profile, two users online | Worked |

The two gateway checks were run with local scripts that are not in the repository.

## 10. Live deployment

| App | Host | Public URL |
|---|---|---|
| `frontend` | Vercel | https://project-service-tan.vercel.app |
| `api-gateway` | Railway | https://api-gateway-production-ec50da6c.up.railway.app |
| `auth-service` | Railway | https://auth-service-production-ef4c2d0e.up.railway.app |
| `users-service` | Railway | https://users-service-production-c7f71ab5.up.railway.app |

Databases run on **MongoDB Atlas** (separate databases per service: `campus_auth`, `campus_users`, etc.). The frontend calls only `api-gateway` (`NEXT_PUBLIC_GATEWAY_URL`), and `api-gateway` allows `CORS_ORIGIN=https://project-service-tan.vercel.app`.

## 11. Known limits

- The online list is in memory, so it works with one running copy of `users-service`. Several copies would need a shared store such as Redis.
- The token cookie can be read by JavaScript, because the browser code has to send it in a header.
- A token stays valid until it expires. Logout removes it from the browser only.
