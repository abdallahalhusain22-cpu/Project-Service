# Authentication (JWT) – how every service and page uses it

Owner: Abdallah. Read this before you protect a route, a page or a WebSocket.

## The idea in one picture

```
Browser ──(Authorization: Bearer <JWT>)──► API Gateway ──(x-api-key + x-user-id ...)──► your service
          ?token=<JWT> for SSE / Socket.IO     checks the JWT once
```

1. The user logs in on `/login`. **auth-service** returns a **JWT** (signed with `JWT_SECRET`, valid 1 day).
2. The frontend sends the JWT to the **gateway** with every request.
3. The **gateway checks the JWT** (same `JWT_SECRET`) and forwards the request to your service with these headers:

| Header | Value |
|---|---|
| `x-api-key` | `INTERNAL_API_KEY`, on **every** request, logged in or not |
| `x-user-id` | the user id (only when logged in) |
| `x-user-email` | the user email |
| `x-user-name` | the user name, URI-encoded (`decodeURIComponent`) |
| `x-user-role` | `customer`, `agent` or `admin` |

4. A bad or expired token gets **401 at the gateway**. Your service is never called.
5. The gateway **deletes** any `x-api-key` or `x-user-*` header that comes from the browser, so nobody can fake them.

**Your service never checks the JWT itself and never needs `JWT_SECRET`.** It only checks `x-api-key` and reads `x-user-id`.
**The browser never sees `INTERNAL_API_KEY`.** Never put it in the frontend or in a `NEXT_PUBLIC_` variable.

## Environment variables

| Where | Variable | Value |
|---|---|---|
| auth-service | `JWT_SECRET` | long random string |
| api-gateway | `JWT_SECRET` | **the same** string |
| api-gateway | `INTERNAL_API_KEY` | another long random string |
| every other service | `INTERNAL_API_KEY` | **the same** string as the gateway |

Make a random string with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Abdallah shares the real values privately (not on GitHub). Each one goes in your local `.env` and in your host's environment variables.

## auth-service API (through the gateway)

| Method | URL | Body | Answer |
|---|---|---|---|
| POST | `/api/auth/register` | `{ name, email, password }` | `201 { user, accessToken, expiresIn }` |
| POST | `/api/auth/login` | `{ email, password }` | `200 { user, accessToken, expiresIn }` |
| GET | `/api/auth/me` | header `Authorization: Bearer <token>` | `200 { id, name, email, role, createdAt }` |

Errors: `400` invalid body, `401` wrong email or password / bad token, `409` email already registered.
Password rules: 8 to 72 characters, at least one letter and one number.
Emails listed in `ADMIN_EMAILS` (auth-service env) get the `admin` role when they register.

## In your NestJS service

### 1. A guard for HTTP routes (copy into your service)

```ts
// src/common/gateway-user.guard.ts
import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';

export type GatewayUser = { id: string; email: string; name: string; role: 'customer' | 'agent' | 'admin' };

export function isGatewayKey(value: unknown): boolean {
  const expected = process.env.INTERNAL_API_KEY ?? '';
  if (typeof value !== 'string' || !expected) return false;
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function userFromHeaders(headers: Record<string, unknown>): GatewayUser | null {
  const id = headers['x-user-id'];
  if (typeof id !== 'string' || !id) return null;
  return {
    id,
    email: String(headers['x-user-email'] ?? ''),
    name: decodeURIComponent(String(headers['x-user-name'] ?? '')),
    role: headers['x-user-role'] === 'admin' ? 'admin' : 'customer',
  };
}

// Request must come through the gateway AND from a logged-in user.
@Injectable()
export class GatewayUserGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    if (!isGatewayKey(req.headers['x-api-key'])) throw new UnauthorizedException('Call this service through the API Gateway');
    const user = userFromHeaders(req.headers);
    if (!user) throw new UnauthorizedException('Login required');
    req.user = user;
    return true;
  }
}

// @CurrentUser() user: GatewayUser
export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest().user);
```

Use it, and take the user id **from the token**, never from the URL:

```ts
@Get('me')
@UseGuards(GatewayUserGuard)
myNotifications(@CurrentUser() user: GatewayUser) {
  return this.service.findByUser(user.id);   // not @Param('userId')
}
```

- Admin only: after the guard, `if (user.role !== 'admin') throw new ForbiddenException()`.
- Service-to-service calls (for example payments → notifications) keep sending `x-api-key: INTERNAL_API_KEY` from the backend. That is fine: the key stays on the server.

### 2. WebSocket (Socket.IO)

The gateway puts the same headers on the Socket.IO handshake:

```ts
@WebSocketGateway({ namespace: '/notifications' })
export class NotificationsGateway implements OnGatewayConnection {
  handleConnection(client: Socket) {
    const user = userFromHeaders(client.handshake.headers);
    if (!isGatewayKey(client.handshake.headers['x-api-key']) || !user) {
      client.disconnect(true);
      return;
    }
    client.data.user = user;
    client.join(`user:${user.id}`);
  }
}
```

Do **not** read `client.handshake.auth.userId` or `auth.apiKey`: anything in `auth` comes from the browser and can be faked.

### 3. SSE

Nothing special: an `@Sse()` route is a normal HTTP route, so `GatewayUserGuard` works on it.

## In the Next.js frontend

```ts
import { login, register, logout, getToken, getStoredUser } from '@/lib/auth';   // client components
import { getServerToken, getServerUser } from '@/lib/auth-server';             // server components
import { api } from '@/lib/api';
import { connectSocket, openStream } from '@/lib/socket';
```

| Case | Code |
|---|---|
| CSR page / client component | `api('/notifications/me', { token: getToken() })` |
| SSR page (server component) | `api('/orders/me', { token: await getServerToken(), cache: 'no-store' })` |
| Who is logged in (server) | `const user = await getServerUser(); if (!user) redirect('/login');` |
| Who is logged in (client) | `getStoredUser()` (saved at login) |
| Socket.IO | `connectSocket('notifications', '/notifications')`, the token is added for you |
| SSE | `openStream('/orders/123/stream')`, the token is added for you |

The token is kept in a cookie named `token`, so server components can read it too.
`/login` and `/register` are ready. After login the top bar shows the user name and a Logout button.

## Test it quickly

```powershell
# 1. Register
curl.exe -X POST http://localhost:4000/api/auth/register -H "Content-Type: application/json" -d "{\"name\":\"Mona\",\"email\":\"mona@msa.edu\",\"password\":\"secret123\"}"
# 2. Copy accessToken from the answer, then:
curl.exe http://localhost:4000/api/auth/me -H "Authorization: Bearer <accessToken>"
```

## Security notes

- Passwords are stored as **bcrypt** hashes. The hash is never returned.
- Login gives the same error for an unknown email and a wrong password.
- Tokens use HS256 and expire (`JWT_EXPIRES_IN`, default `1d`). After that the user logs in again.
- A token in `?token=` is removed by the gateway before the request reaches the service, so it does not show in service logs.
