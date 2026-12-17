import type { IncomingMessage } from 'node:http';
import { Logger } from '@nestjs/common';
import jwt from 'jsonwebtoken';

// Authentication happens HERE, once, for every service.
//
// 1. The browser sends its JWT (from auth-service) as
//      Authorization: Bearer <token>        normal requests
//      ?token=<token>                       EventSource (SSE) and Socket.IO, which cannot set headers
// 2. The gateway checks the token with JWT_SECRET.
//      no token      -> forwarded as a guest (no x-user-* headers)
//      bad/expired   -> 401, the service is never called
//      valid         -> forwarded with x-user-id, x-user-email, x-user-name, x-user-role
// 3. Every forwarded request gets x-api-key = INTERNAL_API_KEY.
//    Services accept a request only if this key matches, so the key never reaches the browser,
//    and a request that skips the gateway is refused.
// 4. Any x-api-key / x-user-* header sent by the browser is removed first, so nobody can fake them.

export type GatewayUser = { id: string; email: string; name: string; role: string };

export const INTERNAL_HEADERS = ['x-api-key', 'x-user-id', 'x-user-email', 'x-user-name', 'x-user-role'] as const;

const logger = new Logger('GatewayAuth');

type TokenPayload = { sub?: unknown; email?: unknown; name?: unknown; role?: unknown };

export type AuthResult =
  | { ok: true; user: GatewayUser | null }
  | { ok: false; status: 401 | 500; message: string };

function readToken(req: IncomingMessage): string | null {
  const [scheme, value] = (req.headers.authorization ?? '').split(' ');
  if (scheme === 'Bearer' && value) return value;
  const query = new URL(req.url ?? '/', 'http://gateway').searchParams.get('token');
  return query || null;
}

export function authenticate(req: IncomingMessage): AuthResult {
  const token = readToken(req);
  if (!token) return { ok: true, user: null };

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    logger.error('JWT_SECRET is not set in the gateway, so no token can be checked');
    return { ok: false, status: 500, message: 'Gateway is missing JWT_SECRET' };
  }
  try {
    const p = jwt.verify(token, secret, { algorithms: ['HS256'] }) as TokenPayload;
    if (typeof p.sub !== 'string') return { ok: false, status: 401, message: 'Invalid token' };
    return {
      ok: true,
      user: { id: p.sub, email: String(p.email ?? ''), name: String(p.name ?? ''), role: String(p.role ?? 'customer') },
    };
  } catch (err) {
    const expired = err instanceof jwt.TokenExpiredError;
    return { ok: false, status: 401, message: expired ? 'Token expired, log in again' : 'Invalid token' };
  }
}

// The headers the service should receive (on top of the browser's own headers).
export function internalHeaders(user: GatewayUser | null): Record<string, string> {
  const headers: Record<string, string> = {};
  const key = process.env.INTERNAL_API_KEY;
  if (key) headers['x-api-key'] = key;
  if (user) {
    headers['x-user-id'] = user.id;
    headers['x-user-email'] = user.email;
    // Header values must be plain ASCII, so the name is URI-encoded (decodeURIComponent in the service).
    headers['x-user-name'] = encodeURIComponent(user.name);
    headers['x-user-role'] = user.role;
  }
  return headers;
}

// Removes ?token=... from a URL before it is forwarded, so tokens do not end up in service logs.
export function stripTokenFromUrl(url: string): string {
  if (!url.includes('token=')) return url;
  const parsed = new URL(url, 'http://gateway');
  parsed.searchParams.delete('token');
  return parsed.pathname + parsed.search;
}
