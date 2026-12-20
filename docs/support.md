# Support Service – auth, tickets, and styling

Read this before changing `support-service` (`tickets.controller.ts`, `tickets.service.ts`, `ticket.dto.ts`) or the ticket board styles in `globals.css`.
Gateway header rules come from [auth.md](auth.md).

## The idea in one picture

```
Browser ──(Authorization: Bearer <JWT>)──► API Gateway ──(x-api-key + x-user-* ...)──► support-service
          /api/support/tickets             checks JWT once, strips spoofed headers
```

1. **auth-service** issues the JWT; the API Gateway validates it and injects `x-api-key` and `x-user-*` headers.
2. **support-service** never verifies JWTs directly and relies on `GatewayUserGuard` + `@CurrentUser()`.
3. Ticket ownership (`ownerId`) and actor role (`customer`, `agent`, `admin`) are derived from the gateway-injected user, not from the request body.

## Roles and access

| Role | Ticket access | Notes |
|---|---|---|
| `customer` | Only tickets they own (`ownerId === actor.id`) | Filtered in `listTickets`; `getTicketById` throws `ForbiddenException` otherwise |
| `agent` | All tickets | Derived from `x-user-role` |
| `admin` | All tickets | Derived from `x-user-role` |

## Endpoints and payloads

- `POST /support/tickets` — `CreateTicketDto`: `{ title (max 160), description? (max 4000) }`; initializes `status: 'open'` and forwards `Authorization` header.
- `GET /support/tickets?status=open|solved` — lists tickets for the actor; rejects invalid `status` with `BadRequestException`.
- `GET /support/tickets/:id` — fetches one ticket; invalid ObjectIds return `NotFoundException`.
- `PATCH /support/tickets/:id/status` — `UpdateTicketStatusDto`: `{ status: 'open' | 'solved' }`; solved tickets cannot be reopened (`BadRequestException`), and only the owner or staff can change status.

## Lifecycle side effects

- `createTicket` invokes `ChatClientService.provisionRoomForTicket` inside a `try/catch` so ticket creation still succeeds if room provisioning fails.
- `setStatus` persists `statusUpdatedBy`, `statusUpdatedByRole`, and `resolvedAt`, then calls `ChatClientService.syncTicketStatus`.
- Note: `TicketsService.createTicket` currently accepts `@Headers('authorization')` directly on the service method signature; keep that in mind when refactoring layering.

## CSS Classes

- Support Tickets (`globals.css`)
  - `.tickets-page` — outer page container
  - `.tickets-header` — header bar for title, subtitle, and actions
  - `.tickets-subtitle` — muted subtitle text
  - `.tickets-header-actions` — row of header action controls
  - `.tickets-secondary-link` — secondary bordered button/link
  - `.tickets-create-card` — ticket creation card wrapper
  - `.tickets-create-form` — vertical ticket creation form
  - `.tickets-form-footer` — right-aligned submit row
  - `.tickets-list` — vertical list of ticket cards
  - `.ticket-card` — individual ticket container
  - `.ticket-card-top` — title + status badge row
  - `.ticket-title` — ticket heading
  - `.ticket-meta` — secondary metadata row
  - `.ticket-status` — status pill (modifiers: `.is-open`, `.is-solved`)
  - `.ticket-description` — ticket body text (modifier: `.is-empty`)
  - `.ticket-toggle-btn` — inline expand/collapse button
  - `.ticket-actions` — action button row
  - `.ticket-chat-btn` — inline chat navigation button
  - `.ticket-solve-btn` — positive-accent solve button
  - `.tickets-error` — error message spacing
  - `.tickets-empty` — centered empty-state placeholder

## Test it quickly

```powershell
# Run the full Vitest suite in support-service
cd support-service; npx vitest run

# Watch mode during development
cd support-service; npx vitest

# Run a single test file
cd support-service; npx vitest run src/chat/chat.service.spec.ts
```