# chat-service – real-time support chat

Support rooms, persistent messages, and typing indicators over HTTP and Socket.IO.
The browser reaches it only through the API Gateway: HTTP at `/api/chat/...`, Socket.IO at `/ws/chat/socket.io`.
Who the user is comes from the gateway (`x-user-*` headers), see [../docs/auth.md](../docs/auth.md).

## Run locally

```powershell
cd chat-service
npm install
copy .env.example .env      # then set INTERNAL_API_KEY (same value as the gateway)
npm run start:dev
```

MongoDB: local Docker (`mongodb://127.0.0.1:27017/campus_chat`) or Atlas (set `MONGODB_URI`).

## HTTP routes

| Method | Route | Who | Description |
|---|---|---|---|
| GET | `/chat/rooms` | logged in | `customer`: only the rooms they created; `agent`/`admin`: all rooms |
| POST | `/chat/rooms` | logged in | `{ name, ticketId?, participants? }` → created room (the caller becomes its owner) |
| GET | `/chat/rooms/:roomId/messages` | owner, `agent` or `admin` | message history; 403 for another customer, 404 if the room does not exist |
| GET | `/health` | anyone | service and MongoDB status |

A request without the gateway's `x-api-key` gets **401**, so the service cannot be used directly.

## Real time: rooms, messages, and typing

- Socket.IO path `/ws/chat/socket.io` through the API Gateway.
- Handshake auth is enforced server-side via `authenticateSocket` using `x-api-key` and `x-user-*` headers.
- Events: `room:join`, `room:leave`, `room:history`, `message:send`, `message:new`, `typing:update`.
- Sender identity (`sender`, `senderRole`, `user`) is derived server-side from gateway headers rather than client payloads.

## NestJS building blocks used

| Block | File |
|---|---|
| Module | `src/app.module.ts`, `src/chat/chat.module.ts` |
| Controller | `src/chat/chat.controller.ts`, `src/health/health.controller.ts` |
| Service (provider) | `src/chat/chat.service.ts` |
| WebSocket gateway | `src/chat/chat.gateway.ts` |
| DTO | `src/chat/dto/create-room.dto.ts`, `src/chat/dto/send-message.dto.ts` |
| Pipe | global `ValidationPipe` (`whitelist: true`, no `forbidNonWhitelisted` during transition) |
| Guard | `src/guards/gateway-user.guard.ts` (+ `@CurrentUser()`), `src/guards/internal-api-key.guard.ts` |

## Database

Collections `rooms` (`name`, `ownerId`, `ticketId`, `participants`, `status`, `updatedAt`) and `messages` (`roomId`, `sender`, `senderRole`, `content`, `createdAt`).

## Tests

```powershell
npx vitest run
```