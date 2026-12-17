// The list of backend services behind the gateway.
// A request to /api/<name>/... is forwarded to <url>/<name>/...
// Example: GET /api/payments/user/5  ->  GET http://localhost:4007/payments/user/5
//
// Each member only sets the URL of their service in .env (locally) or in the
// host's environment variables (online). No code change is needed.
export interface ServiceTarget {
  name: string;
  envVar: string;
  defaultUrl: string;
  owner: string;
}

export const SERVICES: ServiceTarget[] = [
  { name: 'auth', envVar: 'AUTH_SERVICE_URL', defaultUrl: 'http://localhost:4001', owner: 'Abdallah' },
  { name: 'users', envVar: 'USERS_SERVICE_URL', defaultUrl: 'http://localhost:4002', owner: 'Abdallah' },
  { name: 'products', envVar: 'PRODUCTS_SERVICE_URL', defaultUrl: 'http://localhost:4003', owner: 'Tohamy' },
  // products-service also serves /categories and orders-service also serves /cart (see aliases below)
  { name: 'orders', envVar: 'ORDERS_SERVICE_URL', defaultUrl: 'http://localhost:4006', owner: 'Tohamy' },
  { name: 'payments', envVar: 'PAYMENTS_SERVICE_URL', defaultUrl: 'http://localhost:4007', owner: 'Mazen' },
  { name: 'notifications', envVar: 'NOTIFICATIONS_SERVICE_URL', defaultUrl: 'http://localhost:4008', owner: 'Mazen' },
  { name: 'chat', envVar: 'CHAT_SERVICE_URL', defaultUrl: 'http://localhost:4009', owner: 'Yahia' },
  { name: 'support', envVar: 'SUPPORT_SERVICE_URL', defaultUrl: 'http://localhost:4010', owner: 'Yahia' },
  { name: 'reviews', envVar: 'REVIEWS_SERVICE_URL', defaultUrl: 'http://localhost:4011', owner: 'Logine' },
  { name: 'analytics', envVar: 'ANALYTICS_SERVICE_URL', defaultUrl: 'http://localhost:4012', owner: 'Logine' },
];

export function serviceUrl(service: ServiceTarget): string {
  return (process.env[service.envVar] || service.defaultUrl).replace(/\/+$/, '');
}

// Routes that live inside another service: /api/categories/... -> products-service /categories/...
const ALIASES: Record<string, string> = { categories: 'products', cart: 'orders' };

export function findService(name: string): ServiceTarget | undefined {
  const target = ALIASES[name] ?? name;
  return SERVICES.find((s) => s.name === target);
}
