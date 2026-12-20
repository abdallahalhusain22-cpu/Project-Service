# Yahia's part – Campus Shop

Yahia Hamed Sayed Hamed, ID 247993. CS425 Service-Oriented Computing, team project.

This file describes one member's part: what each piece does, how it works, and how to integrate it.
See the individual service documentation files for more details

## 1. Summary

| Requirement | What covers it | Status |
|---|---|---|
| Support ticket service | `support-service`: `TicketsController`, `TicketsService`, DTOs, ownership scoping | Done |
| Chat service integration | Ticket-linked room provisioning (`POST /chat/rooms/by-ticket/:ticketId`) and status sync | Done |
| Real-time chat gateway | `ChatGateway` room join/leave, messages, typing indicators, `Authorization` forwarding | Done |
| Frontend ticket & chat UX | Ticket-linked `/chat?ticketId=...` flow, read-only closed rooms, rollback of presence UI | Done |
| Presence tracking | Experimental `roomPresence` / `room:presence` | Rolled back |
| Deployment | Frontend, gateway, and services online, MongoDB Atlas | **Pending / check repo status** |

## 2. Architecture & Integration

- **`support-service` -> `chat-service` provisioning:** Creating a ticket calls `ChatClientService.provisionRoomForTicket` inside a non-blocking `try/catch` so ticket creation is not disrupted if chat provisioning fails.
- **Status lifecycle sync:** `TicketsService.setStatus` persists `statusUpdatedBy`, `statusUpdatedByRole`, and `resolvedAt`, then syncs ticket status (`solved` -> `closed`, otherwise `open`).
- **Customer scoping:** Ordinary customers only see their own tickets (`ownerId === actor.id`) and only rooms associated with tickets they can access; `agent` and `admin` retain broader support visibility.

## 3. `support-service` Highlights

- `POST /support/tickets` (`CreateTicketDto`): validates `title` (max 160) and optional `description` (max 4000), initializes `status: 'open'`, forwards `Authorization`.
- `GET /support/tickets?status=open|solved`: lists tickets scoped by role and optional status filter.
- `GET /support/tickets/:id`: validates ObjectId and enforces ownership/staff access.
- `PATCH /support/tickets/:id/status` (`UpdateTicketStatusDto`): prevents reopening `solved` tickets and enforces owner/staff authorization.

## 4. `chat-service` & Frontend Highlights

- `ChatGateway` (`chat.gateway.ts`): extracts and forwards `Bearer` tokens, handles `room:join`, `room:leave`, `message:send`, and `typing:update`, and excludes rolled-back `roomPresence` state.
- `app/chat/page.tsx`: removes standalone room creation in favor of ticket-linked rooms, disables composer/typing when `status === 'closed'`, and uses `SubmitEvent`.
- `globals.css`: maintains `.tickets-*` / `.ticket-*` and `.chat-*` styling classes.