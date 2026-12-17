# users-service (Abdallah) – port 4002

Member profiles and the real-time feature **"Who is online now"** (WebSocket).
The browser reaches it only through the API Gateway: HTTP at `/api/users/...`, Socket.IO at `/ws/users/socket.io`.
Who the user is comes from the gateway (`x-user-*` headers), see [../docs/auth.md](../docs/auth.md).

## Run locally

```powershell
cd users-service
npm install
copy .env.example .env      # then set INTERNAL_API_KEY (same value as the gateway)
npm run start:dev
```

## HTTP routes

| Method | Route | Who | Description |
|---|---|---|---|
| GET | `/users` | anyone (through the gateway) | all members, public fields only (no email, no phone) |
| GET | `/users/me` | logged in | my profile (created on my first visit from the token data) |
| PATCH | `/users/me` | logged in | `{ phone?, faculty?, bio? }` → my updated profile |
| GET | `/users/online` | anyone | who is online now `{ count, users }` |
| GET | `/users/:userId` | anyone | one member's public profile |
| GET | `/health` | anyone | service and MongoDB status |

A request without the gateway's `x-api-key` gets **401**, so the service cannot be used directly.

## Real time: who is online now

```ts
// Next.js (client component)
import { useOnline } from '@/lib/use-online';
const online = useOnline();   // { count, users: [{ id, name, since }] }, live
```

- Namespace `/online`. The gateway checks the JWT (`?token=`) and adds `x-user-*` and `x-api-key` to the handshake.
- Logged-in users are counted; guests can watch the list but are not counted.
- A user with several tabs counts once and goes offline when the **last** tab closes.
- Every change is pushed to everyone as the event `online` `{ count, users }`. `lastSeenAt` is saved in MongoDB.

## Pages (frontend)

| Page | Rendering | Data |
|---|---|---|
| `/profile` | **SSR** (token read from the cookie on the server) | `GET /users/me`, edit form sends `PATCH /users/me` |
| `/users` | **ISR** (`revalidate = 60`) + live online column | `GET /users` + WebSocket |
| `/about` | **SSG** (`force-static`) | none |
| `/login`, `/register` | **CSR** | auth-service |

The top bar shows "● N online" on every page.

## NestJS building blocks used

| Block | File |
|---|---|
| Module | `src/app.module.ts`, `src/users/users.module.ts` |
| Controller | `src/users/users.controller.ts`, `src/health/health.controller.ts` |
| Service (provider) | `src/users/users.service.ts`, `src/online/online.service.ts` |
| WebSocket gateway | `src/online/online.gateway.ts` |
| DTO | `src/users/dto/update-profile.dto.ts` |
| Pipe | global `ValidationPipe` in `src/main.ts` |
| Guard | `GatewayGuard`, `LoggedInGuard` in `src/common/gateway-auth.ts` (+ `@CurrentUser()`) |
| Middleware | `src/common/logger.middleware.ts` |
| Interceptor | `src/common/response-time.interceptor.ts` (`X-Response-Time` header) |
| Exception filter | `src/common/all-exceptions.filter.ts` (hides internal errors behind a short 500) |

## Database

Collection `profiles`: `userId` (unique, from auth-service), `name`, `email`, `role`, `phone`, `faculty`, `bio`, `lastSeenAt`, `createdAt`, `updatedAt`.

## Tests

```powershell
npm test
```
