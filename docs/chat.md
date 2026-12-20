# Chat Service – auth, events, and integration

Read this before changing `chat-service`, `lib/chat-client.ts`, or `app/chat/page.tsx`.
Gateway header rules come from [auth.md](auth.md).

## The idea in one picture

```
Browser ──(Authorization: Bearer <JWT>)──► API Gateway ──(x-api-key + x-user-* ...)──► chat-service
          Socket.IO /ws/chat/socket.io     checks JWT once, strips spoofed headers
```

1. **auth-service** issues the JWT; the API Gateway validates it and injects `x-api-key` and `x-user-*` headers.
2. **chat-service** never verifies JWTs directly and does not need `JWT_SECRET`.
3. `GatewayUserGuard` (HTTP) and `authenticateSocket` (Socket.IO) validate `INTERNAL_API_KEY` with `timingSafeEqual` and populate actor identity (`id`, `email`, `name`, `role`).

## Environment variables

| Where | Variable | Value |
|---|---|---|
| api-gateway | `INTERNAL_API_KEY` | long random string |
| chat-service | `INTERNAL_API_KEY` | **the same** string as the gateway |
| chat-service | `MONGODB_URI` | MongoDB connection string |
| frontend | `NEXT_PUBLIC_GATEWAY_URL` / `NEXT_PUBLIC_API_GATEWAY_URL` | gateway base URL (never `INTERNAL_API_KEY`) |

## API endpoints

All routes below are guarded by `GatewayUserGuard` and forwarded through the API Gateway under `/api/chat/...`:

| Method | Route | Body / Params | Access & behavior |
|---|---|---|---|
| `GET` | `/chat/rooms` | – | Lists rooms; `agent`/`admin` see all rooms, while other roles only get rooms tied to tickets they can access |
| `POST` | `/chat/rooms` | `CreateRoomDto` (`ticketId`, optional `name`) | Rejects rooms without `ticketId` (`ForbiddenException`); delegates to `getOrCreateRoomByTicket` |
| `GET` | `/chat/rooms/by-ticket/:ticketId` | `:ticketId` | Checks ticket access via `SupportClientService`, syncs room status (`solved` -> `closed`, else `open`), and returns/creates the room |
| `POST` | `/chat/rooms/by-ticket/:ticketId` | `:ticketId` | Idempotent ticket-room provisioning (handles duplicate-key races on `ticketId`) |
| `PATCH` | `/chat/rooms/by-ticket/:ticketId/status` | `:ticketId`, `UpdateRoomStatusDto` (`status`) | Checks ticket access and updates room `status` (`open` or `closed`) |
| `GET` | `/chat/rooms/:roomId/messages` | `:roomId` | returns messages for room `roomId`, sorted by `createdAt` ascending |

## Roles and access

| Role | Room access | Notes |
|---|---|---|
| `customer` | Only rooms tied to tickets they own/can access | Checked via `SupportClientService.assertCanAccessTicket` and filtered room listings |
| `agent` | Broader support queues | Derived from `x-user-role` |
| `admin` | Broader support queues | Derived from `x-user-role` |

## Payload contract (server-derived identity)

- `room:join` / `room:leave`: `{ roomId }`
- `typing:update`: `{ roomId, isTyping }`
- `message:send`: `{ roomId, content }`

Do not send `user`, `sender`, or `senderRole` from the client. `ValidationPipe` uses `whitelist: true` (without `forbidNonWhitelisted`) so legacy fields are stripped cleanly during rollout.

## Frontend integration

- `lib/chat-client.ts`: `fetchRooms(token)`, `getOrCreateRoomByTicket(ticketId, token)`, and `createChatSocket(token)` attach `Authorization: Bearer <token>` and handshake credentials from `auth.ts`.
- `app/chat/page.tsx`: gates on `getToken()` / `getStoredUser()` / `onAuthChange`, opens ticket-linked rooms (`/chat?ticketId=...`), enforces read-only state on `closed` rooms, renders server-persisted `sender` and `senderRole`, and uses `SubmitEvent` on form handlers.

## CSS Classes

- Support Chat (`app/chat/page.tsx`)
  - `.chat-page` — outer page container
  - `.chat-header` — header bar for title, subtitle, and controls
  - `.chat-subtitle` — muted subtitle text
  - `.chat-header-controls` — row of header action controls
  - `.chat-name-input` — display name input (legacy/unused in server-derived flow)
  - `.chat-role-select` — role selector (legacy/unused in server-derived flow)
  - `.chat-layout` — two-column sidebar + thread grid
  - `.chat-room-list` — scrollable list of ticket rooms
  - `.chat-room-item` — room selector button (modifiers: `.is-active`)
  - `.chat-room-title` — room name label
  - `.chat-room-meta` — secondary room metadata
  - `.chat-thread-card` — main conversation card
  - `.chat-thread-header` — thread title and status bar
  - `.chat-messages` — scrollable message list
  - `.chat-message` — message bubble (modifiers: `.is-self`, `.is-other`)
  - `.chat-message-meta` — sender and timestamp row
  - `.chat-role-tag` — small role pill on messages
  - `.chat-message-body` — message text container
  - `.chat-typing-bar` — live typing indicator strip
  - `.chat-composer` — message input + send button row
  - `.chat-empty` / `.chat-empty-state` — centered empty-state placeholders

## Integration with other services

- **auth-service**: supplies JWTs and user roles (`customer`, `agent`, `admin`).
- **users-service**: independent (`profiles` collection and `/ws/users/socket.io` `/online` namespace); no `chat-service` changes required.
- **support-service**: provisions rooms via `POST /chat/rooms/by-ticket/:ticketId` and syncs ticket status (`solved` -> `closed`, otherwise `open`). Real-time presence tracking was rolled back pending a TTL/heartbeat or Redis-backed design.

## Test it quickly

```powershell
# Run the full Vitest suite in chat-service
cd chat-service; npx vitest run

# Watch mode during development
cd chat-service; npx vitest

# Run a single test file
cd chat-service; npx vitest run src/chat/chat.service.spec.ts
```