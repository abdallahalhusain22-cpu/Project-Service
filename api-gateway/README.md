# API Gateway (port 4000)

The only backend URL the frontend calls. It forwards every request to the right service.

## Run

```
cd api-gateway
npm install
copy .env.example .env
npm run start:dev
```

## How routing works

`/api/<service>/<path>` is forwarded to `<SERVICE_URL>/<service>/<path>`, with the same method, headers, query and body.

| Gateway URL | Goes to |
|---|---|
| `POST /api/auth/login` | `http://localhost:4001/auth/login` |
| `GET /api/payments/user/5` | `http://localhost:4007/payments/user/5` |
| `GET /api/notifications/user/5/unread-count` | `http://localhost:4008/notifications/user/5/unread-count` |

So inside your service, put your routes under a controller with the same name as your service in the table: `@Controller('payments')`, `@Controller('orders')`, and so on.

All 12 services are already listed in `src/services.config.ts`. **You don't need to change gateway code** to add your routes: just run your service on its port. Online, set your service URL in the gateway's environment variables (for example `PAYMENTS_SERVICE_URL=https://payments-xyz.onrender.com`).

## Check

- `GET /health`: the gateway is running.
- `GET /health/services`: calls `/health` on every service and shows `up` or `down`.

If a service is not running, the gateway answers `502 "<name> service is unavailable"`.

## SSE

SSE routes go through `/api` like any other route, and the stream stays open:

```js
new EventSource('http://localhost:4000/api/orders/stream')   // -> orders-service /orders/stream
```

## Authentication

The gateway checks the JWT on every request and WebSocket, then forwards `x-user-id`, `x-user-role` and the internal `x-api-key` to the service. Full guide: [docs/auth.md](../docs/auth.md).

## Authentication

The gateway checks the JWT on every request and WebSocket, then forwards `x-user-id`, `x-user-role` and the internal `x-api-key` to the service. Full guide: [docs/auth.md](../docs/auth.md).

## WebSocket (Socket.IO)

Connect to the gateway with `path: '/ws/<service>/socket.io'`. The gateway forwards it to `<service url>/socket.io`. Your service keeps the default Socket.IO path.

```js
import { io } from 'socket.io-client';

// notifications-service has @WebSocketGateway({ namespace: '/notifications' })
const socket = io('http://localhost:4000/notifications', {
  path: '/ws/notifications/socket.io',
  query: { token },   // the user's JWT. The gateway checks it and sends x-user-id to the service.
});
```

| Service | Frontend connects with |
|---|---|
| notifications (Mazen) | `io('<gateway>/notifications', { path: '/ws/notifications/socket.io' })` |
| chat (Yahia) | `io('<gateway>/<namespace>', { path: '/ws/chat/socket.io' })` |
| users, online now (Abdallah) | `io('<gateway>/<namespace>', { path: '/ws/users/socket.io' })` |

Online, the gateway must run on an always-on host (Render, Railway), not Vercel, so WebSockets stay open.
