## Summary

Creates and integrates `support-service` with `chat-service` around a ticket-only chat architecture, enforces customer-level scoping for tickets and associated chat rooms, rolls back unstable real-time presence tracking, adds `support-service` Vitest unit tests, and updates service documentation.

## Integration Effects (`support-service` <-> `chat-service`)

* **Ticket-Driven Room Provisioning:** Creating a ticket in `support-service` triggers room provisioning via `POST /chat/rooms/by-ticket/:ticketId` in a non-blocking `try/catch` so ticket creation still succeeds if chat provisioning is temporarily unavailable.
* **Lifecycle & Read-Only Enforcement:** Ticket status transitions sync to room state (`solved` -> `closed`, otherwise `open`), preventing reopening of solved tickets and disabling typing and message submission in the chat UI once a room is closed.
* **Customer Access Scoping:** Ordinary `customer` users are restricted to their own tickets (`ownerId`) and only see chat rooms linked to tickets they are authorized to access, while `agent` and `admin` roles retain broader support queue visibility.

## Changes

* **`support-service`:**
  * `TicketsController` & `TicketsService`: Added ticket ownership checks, status-filter validation, reopening prevention, audit metadata (`statusUpdatedBy`, `statusUpdatedByRole`, `resolvedAt`), and non-blocking chat room provisioning/sync.
  * `ChatClientService`: Provisions ticket-linked rooms via `POST /chat/rooms/by-ticket/:ticketId`, syncs room status via `PATCH /chat/rooms/by-ticket/:ticketId/status`, and handles gateway errors gracefully.
  * Vitest unit tests: Added `tickets.controller.spec.ts`, `tickets.service.spec.ts`, and `chat-client.service.spec.ts`.
* **`chat-service`:**
  * `ChatController` & `ChatService`: Enforced ticket-linked room creation, filtered room listings by ticket access for non-staff roles, and synced room status on ticket updates.
  * `ChatGateway`: Maintained `room:join`, `room:leave`, `message:send`, and `typing:update` without `roomPresence` / `room:presence`.
* **Frontend & Styling:**
  * `app/chat/page.tsx`: Removed standalone room creation UI in favor of ticket-linked entry points (`/chat?ticketId=...`), removed presence state, and enforced read-only composer behavior on closed rooms.
  * `globals.css`: Maintained support ticket and chat layout/status classes.
* **Documentation:**
  * Added `docs/yahua.md` (An overview of my contributions, so far).
  * Added `docs/support.md` (focused on `support-service` tickets and CSS classes).
  * Updated `docs/chat.md` (HTTP API endpoints and Vitest test commands).

## Verification & Follow-ups

* Run `support-service` Vitest tests (`npx vitest run`) and `chat-service` Vitest suite.
* Resolve any remaining upstream merge conflicts against `main` before merging.
* Revisit real-time presence in a future PR using a TTL/heartbeat or Redis-backed design.