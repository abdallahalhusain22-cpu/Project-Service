# auth-service (Abdallah) – port 4001

Register, login and JWT for Campus Shop. The frontend reaches it only through the API Gateway (`/api/auth/...`).
How the other services use the token: [../docs/auth.md](../docs/auth.md).

## Run locally

```powershell
cd auth-service
npm install
copy .env.example .env      # then set JWT_SECRET (same value as the gateway)
npm run start:dev
```

MongoDB: local Docker (`mongodb://127.0.0.1:27017/campus_auth`) or Atlas (set `MONGODB_URI`).

## Routes

| Method | Route | Description |
|---|---|---|
| POST | `/auth/register` | `{ name, email, password }` → `201 { user, accessToken, expiresIn }` |
| POST | `/auth/login` | `{ email, password }` → `200 { user, accessToken, expiresIn }` |
| GET | `/auth/me` | `Authorization: Bearer <token>` → the user |
| GET | `/health` | service and MongoDB status |

## NestJS building blocks used

| Block | File |
|---|---|
| Module | `src/app.module.ts`, `src/auth/auth.module.ts` |
| Controller | `src/auth/auth.controller.ts`, `src/health/health.controller.ts` |
| Service (provider) | `src/auth/auth.service.ts` |
| DTO | `src/auth/dto/register.dto.ts`, `src/auth/dto/login.dto.ts` |
| Pipe | global `ValidationPipe` in `src/main.ts` (whitelist, rejects unknown fields) |
| Guard | `src/auth/guards/jwt-auth.guard.ts` (+ `@CurrentUser()` decorator) |
| Middleware | `src/common/logger.middleware.ts` (logs method, URL, status, time; never the body) |
| Interceptor | `src/common/no-store.interceptor.ts` (`Cache-Control: no-store` on every answer) |
| Exception filter | `src/common/mongo-duplicate.filter.ts` (duplicate email → 409) |

## Database

Collection `users`: `name`, `email` (unique, lowercase), `passwordHash` (bcrypt, never returned), `role` (`customer` / `admin`), `createdAt`, `updatedAt`.

## Tests

```powershell
npm test
```
