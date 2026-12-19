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

## Roles and access

| Role | Room access | Notes |
|---|---|---|
| `customer` | Only rooms they created | `ownerId` is saved from `x-user-id`. `ChatService.assertRoomAccess` checks it on HTTP and on every socket event |
| `agent` | Broader support queues | Derived from `x-user-role` |
| `admin` | Broader support queues | Derived from `x-user-role` |

## Payload contract (server-derived identity)

- `room:join` / `room:leave`: `{ roomId }`
- `typing:update`: `{ roomId, isTyping }`
- `message:send`: `{ roomId, content }`

Do not send `user`, `sender`, or `senderRole` from the client. `ValidationPipe` uses `whitelist: true` (without `forbidNonWhitelisted`) so legacy fields are stripped cleanly during rollout.

## Frontend integration

- `lib/chat-client.ts`: `fetchRooms(token)`, `createChatRoom(payload, token)`, and `createChatSocket(token)` attach `Authorization: Bearer <token>` and handshake credentials from `auth.ts`.
- `app/chat/page.tsx`: gates on `getToken()` / `getStoredUser()` / `onAuthChange`, renders server-persisted `sender` and `senderRole`, and uses `React.SubmitEvent` on form handlers.

## CSS Classes

- Support Chat (`app/chat/page.tsx`)
  - `.chat-page` — outer page container
  - `.chat-header` — header bar for title, subtitle, and controls
  - `.chat-subtitle` — muted subtitle text
  - `.chat-header-controls` — row of header action controls
  - `.chat-name-input` — display name input (legacy/unused in server-derived flow)
  - `.chat-role-select` — role selector (legacy/unused in server-derived flow)
  - `.chat-layout` — two-column sidebar + thread grid
  - `.chat-room-form` — room creation form
  - `.chat-room-list` — scrollable list of rooms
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
- **support-service (future)**: can link rooms to tickets. Customer access is already limited by `ownerId`.

## Test it quickly

```powershell
# Unauthenticated request through gateway -> 401
curl.exe http://localhost:4000/api/chat/rooms

# Direct bypass without x-api-key -> 401
curl.exe http://localhost:4003/chat/rooms

# Authenticated request through gateway
curl.exe http://localhost:4000/api/chat/rooms -H "Authorization: Bearer <accessToken>"
```