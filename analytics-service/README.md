# analytics-service (port 4012)

Owner: Logine. Sales numbers, best sellers and the live admin dashboard (SSE).

```
npm install
copy .env.example .env      (then fill INTERNAL_API_KEY and ANALYTICS_SERVICE_SECRET)
npm run start:dev
npm test
npm run simulate            (5 demo orders, to see the dashboard move)
npm run simulate -- clear   (deletes the demo orders)
```

Needs MongoDB. Routes, and what `orders-service` must send: [docs/logine.md](../docs/logine.md).
