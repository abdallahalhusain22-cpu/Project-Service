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

WebSocket and SSE forwarding will be added later.
