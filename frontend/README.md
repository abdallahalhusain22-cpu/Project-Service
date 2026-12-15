# Frontend (Next.js, port 3000)

One Next.js app for the whole team. Each member adds their own pages.

## Run

```
cd frontend
npm install
copy .env.example .env.local
npm run dev
```

Run the API Gateway too (`cd api-gateway`, `npm run start:dev`). The home page shows which services are up.

## Rules

- Call the backend **only through the gateway**, using `lib/api.ts` and `lib/socket.ts`. Never write a service port (4001, 4007, ...) in the frontend.
- Only create **your own pages**. Shared files (`app/layout.tsx`, `lib/*`, `globals.css`) are changed by Abdallah only, to avoid conflicts. If you need a change there, ask.
- Put components used only by your pages next to them, for example `app/checkout/CheckoutForm.tsx`.
- Every member needs one page of each type: CSR, SSR, SSG, ISR.

## Pages per member (already in the menu)

| Member | CSR | SSR | SSG | ISR |
|---|---|---|---|---|
| Abdallah | `/login`, `/register` | `/profile` | `/about` | `/users` |
| Tohamy | `/admin/products/new` | `/search` | `/categories` | `/products/[id]` |
| Hala | `/cart` | `/orders` | `/shipping-policy` | `/orders/[id]` |
| Mazen | `/checkout` | `/notifications` | `/payment-methods` | `/payments/history` |
| Yahia | `/chat` | `/tickets` | `/faq` | `/tickets/solved` |
| Logine | `/admin/dashboard` | `/reviews` | `/about-shop` | `/best-sellers` |

A page is the file `app/<route>/page.tsx`. Example: `/checkout` is `app/checkout/page.tsx`.

## How to write each type

**CSR** (runs in the browser): add `"use client"` and load data in `useEffect`.

```tsx
"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function CartPage() {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => { api<any[]>("/cart/me").then(setItems); }, []);
  return <ul>{items.map((i) => <li key={i.id}>{i.name}</li>)}</ul>;
}
```

**SSR** (rendered on the server on every request): `cache: "no-store"`.

```tsx
import { api } from "@/lib/api";

export default async function OrdersPage() {
  const orders = await api<any[]>("/orders", { cache: "no-store" });
  return <ul>{orders.map((o) => <li key={o.id}>{o.status}</li>)}</ul>;
}
```

**SSG** (built once at build time): `cache: "force-cache"`, or a page with no data.

```tsx
import { api } from "@/lib/api";

export default async function CategoriesPage() {
  const categories = await api<any[]>("/categories", { cache: "force-cache" });
  return <ul>{categories.map((c) => <li key={c.id}>{c.name}</li>)}</ul>;
}
```

**ISR** (static, rebuilt in the background every N seconds): `export const revalidate`.

```tsx
import { api } from "@/lib/api";

export const revalidate = 60;

export default async function BestSellersPage() {
  const products = await api<any[]>("/analytics/best-sellers");
  return <ol>{products.map((p) => <li key={p.id}>{p.name}</li>)}</ol>;
}
```

For a dynamic route like `/products/[id]` with ISR, also export `generateStaticParams` (it can return `[]`).

## Real-time

```tsx
"use client";
import { connectSocket, openStream } from "@/lib/socket";

// WebSocket: service name in the gateway + your namespace
const socket = connectSocket("notifications", "/notifications", { userId: "5" });
socket.on("notification", (n) => console.log(n));

// SSE: any stream route of your service, through /api
const stream = openStream("/orders/123/stream");
stream.onmessage = (e) => console.log(JSON.parse(e.data));
```
