
# Payments & Notifications Services

## 1. Developer Information

- Developer: Mazen Helal Selim
- Student ID: 242745
- Course: CS425
- Project: Campus Shop Microservices

## 2. Responsibilities

- Payments Service
- Notifications Service
- Payment Webhook
- Real-Time Notifications
- Notification Bell
- Checkout Page
- Payment History Page
- Payment Methods Page
- Notifications Page
- Security and Automated Testing

## 3. Technology Stack

- NestJS
- Next.js
- TypeScript
- MongoDB Atlas
- Mongoose
- Socket.IO
- Jest
- Supertest
- REST API

## 4. Architecture

The frontend communicates with backend microservices
through the API Gateway.

| Component | Port |
|---|---|
| Next.js Frontend | 3000 |
| API Gateway | 4000 |
| Auth Service | 4001 |
| Payments Service | 4007 |
| Notifications Service | 4008 |

Each microservice maintains its own database.
Services communicate through HTTP APIs without
direct access to another service's database.

## 5. Payments Service

The Payments Service manages payment records,
transaction statuses, payment history and webhooks.

### Supported Payment Methods

- Card
- Cash
- Wallet

### Payment Statuses

- Pending
- Completed
- Failed
- Refunded

### API Endpoints

Paths below are relative to the API Gateway's
`/api` prefix.

| Method | Endpoint | Access |
|---|---|---|
| POST | /payments | Authenticated user (verifies order owner and total from orders-service) |
| GET | /payments | Admin only |
| GET | /payments/me | Authenticated user |
| GET | /payments/:id | Owner or admin |
| POST | /payments/webhook | Webhook secret |

The service also provides a direct `/health` endpoint.

### Payment Webhook

The webhook processes simulated payment status updates.

Features:

- Secret verification
- DTO validation
- Transaction lookup
- Duplicate event protection
- Conflicting status protection
- Atomic payment and outbox updates

No real financial transactions are processed.

### Notification Outbox

Payment status updates and notification events
are stored within a MongoDB transaction.

A background worker processes notification events
every five seconds.

Features:

- Automatic retry
- Exponential backoff
- Maximum of five delivery attempts
- Processing locks
- Duplicate notification protection
- Delivery status tracking

## 6. Notifications Service

The Notifications Service manages persistent
user notifications and real-time updates.

### Notification Types

- Payment
- Order
- System

### API Endpoints

| Method | Endpoint | Access |
|---|---|---|
| POST | /notifications | Trusted service credentials |
| GET | /notifications/me | Authenticated user |
| GET | /notifications/me/unread-count | Authenticated user |
| PATCH | /notifications/me/:id/read | Notification owner |
| PATCH | /notifications/me/read-all | Authenticated user |

The service also provides a direct `/health` endpoint.

### WebSocket Integration

- Namespace: /notifications
- Gateway socket path: /ws/notifications/socket.io
- Authentication: JWT through the API Gateway
- User-specific rooms: user:{userId}

### WebSocket Events

| Event | Purpose |
|---|---|
| connected | Confirms authenticated connection |
| newNotification | Delivers a new notification |
| unreadCount | Updates the unread notification count |

Notifications are delivered only to the
corresponding authenticated user's room.

## 7. Frontend Rendering Strategies

| Page | Route | Rendering |
|---|---|---|
| Checkout | /checkout | CSR |
| Notifications | /notifications | SSR |
| Payment Methods | /payment-methods | SSG |
| Payment History | /payments/history | ISR |

### Checkout - CSR

Interactive checkout page using client-side rendering.
Loads the authenticated user's real unpaid order from `orders-service`, lets the user choose Card / Cash / Wallet, and calls `POST /api/payments` to create a verified payment record (the server reads the real order owner and total from `orders-service` using `x-api-key` and `x-service-secret`).
When a completed webhook arrives at `POST /api/payments/webhook`, `payments-service` marks the order paid via `PATCH /orders/internal/:id/paid` (sending `x-api-key` and `x-service-secret`) and queues a real-time notification via the outbox worker.

### Notifications - SSR

Notifications are fetched on the server using
the authenticated user's token.

The page also supports real-time updates,
individual read actions and marking all as read.

### Payment Methods - SSG

Static information about supported payment methods.

### Payment History - ISR

The static page shell is regenerated every
60 seconds.

Private payment records are fetched separately
on the client using authenticated requests
with caching disabled.

Personal payment records are not included
in the shared static page cache.

### Notification Bell

The notification bell displays:

- Real-time unread notification count
- Recent notifications
- WebSocket connection status
- Navigation to the notifications page

## 8. Security

Security features include:

- Gateway-based JWT authentication
- Internal API key verification
- Role-based authorization
- Payment ownership verification
- Notification ownership verification
- Webhook secret verification
- Service-to-service secret verification
- Constant-time secret comparison
- DTO validation
- Rejection of malformed user headers
- WebSocket user isolation
- Separate service databases
- Environment-based secret configuration

The API Gateway is responsible for validating JWTs
and replacing untrusted identity headers.

Payment creation remains disabled until order
ownership and authoritative pricing can be verified.

## 9. Environment Variables

### Payments Service

- PORT
- MONGODB_URI
- INTERNAL_API_KEY
- PAYMENT_WEBHOOK_SECRET
- NOTIFICATIONS_SERVICE_URL
- NOTIFICATIONS_API_KEY
- NOTIFICATION_SERVICE_SECRET

### Notifications Service

- PORT
- MONGODB_URI
- INTERNAL_API_KEY
- NOTIFICATION_SERVICE_SECRET

### Frontend

- NEXT_PUBLIC_GATEWAY_URL

Use the provided `.env.example` files.

Actual credentials must be configured locally
or through the deployment platform.

Never commit `.env` files or production secrets.

## 10. Running the Project

Configure the environment variables before
starting the services.

### Payments Service

    cd payments-service
    npm ci
    npm run start:dev

### Notifications Service

    cd notifications-service
    npm ci
    npm run start:dev

### Frontend

    cd frontend
    npm ci
    npm run dev

The Auth Service and API Gateway must also
be running with compatible configuration.

### Production Frontend

    cd frontend
    npm run build
    npm run start

## 11. Automated Testing

Run the following commands inside each service:

    npm test -- --runInBand
    npm run test:e2e -- --runInBand

Test coverage includes:

- API authentication
- Role-based authorization
- User ownership verification
- Webhook security
- DTO validation
- Notification delivery
- WebSocket room isolation
- Malformed user header handling

Automated HTTP E2E tests use mocked service
dependencies and do not replace full integration
testing against the deployed system.

## 12. Manual Integration Testing

Verified scenarios include:

- MongoDB Atlas connectivity
- Payment webhook processing
- Notification outbox retry
- Authenticated payment history
- Notification creation
- Real-time notification delivery
- WebSocket user isolation
- Notification bell updates
- Mark notification as read
- Mark all notifications as read
- Notification persistence
- Successful frontend production build
- ISR cache regeneration

### ISR Production Verification

The production server returned:

- HTTP 200 OK
- Cache-Control: s-maxage=60
- x-nextjs-cache: STALE
- Updated ETag
- x-nextjs-cache: HIT

These results confirm static page cache regeneration.

## 13. Remaining Integration Work

- Verify order ownership through the Orders Service.
- Retrieve authoritative order totals.
- Enable secure payment creation.
- Synchronize successful payments with order status.
- Verify non-empty payment history in production.
- Complete final regression testing.
- Complete online deployment.
- Coordinate resolution of intermittent gateway
  authentication request failures observed in PowerShell.

## 14. Conclusion

The Payments and Notifications microservices,
authenticated frontend pages, real-time notifications
and rendering strategies have been implemented.

Final checkout integration and deployment remain
dependent on the shared team infrastructure.
