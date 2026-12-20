# reviews-service (port 4011)

Owner: Logine. Product ratings and comments, one review per user per product.

```
npm install
copy .env.example .env      (then fill INTERNAL_API_KEY and ANALYTICS_SERVICE_SECRET)
npm run start:dev
npm test
```

Needs MongoDB, and `products-service` to add a review. Routes and details: [docs/logine.md](../docs/logine.md).
