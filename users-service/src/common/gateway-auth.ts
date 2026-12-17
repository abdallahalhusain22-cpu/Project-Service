import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, createParamDecorator } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { env } from '../env.js';

// The API Gateway checks the JWT and sends us who the user is (see docs/auth.md):
//   x-api-key   = INTERNAL_API_KEY (proves the request came through the gateway)
//   x-user-id, x-user-email, x-user-name (URI-encoded), x-user-role  (only when logged in)

export type GatewayUser = { id: string; email: string; name: string; role: 'customer' | 'admin' };

type Headers = Record<string, string | string[] | undefined>;

export function isGatewayKey(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const a = Buffer.from(value);
  const b = Buffer.from(env.internalApiKey);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function userFromHeaders(headers: Headers): GatewayUser | null {
  const id = headers['x-user-id'];
  if (typeof id !== 'string' || !id) return null;
  let name = String(headers['x-user-name'] ?? '');
  try {
    name = decodeURIComponent(name);
  } catch {
    // keep the raw value
  }
  return {
    id,
    email: String(headers['x-user-email'] ?? ''),
    name,
    role: headers['x-user-role'] === 'admin' ? 'admin' : 'customer',
  };
}

type GatewayRequest = { headers: Headers; user?: GatewayUser | null };

// Guard: the request must come through the API Gateway (guests allowed).
@Injectable()
export class GatewayGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<GatewayRequest>();
    if (!isGatewayKey(req.headers['x-api-key'])) throw new UnauthorizedException('Call this service through the API Gateway');
    req.user = userFromHeaders(req.headers);
    return true;
  }
}

// Guard: through the API Gateway AND logged in.
@Injectable()
export class LoggedInGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<GatewayRequest>();
    if (!isGatewayKey(req.headers['x-api-key'])) throw new UnauthorizedException('Call this service through the API Gateway');
    req.user = userFromHeaders(req.headers);
    if (!req.user) throw new UnauthorizedException('Login required');
    return true;
  }
}

// @CurrentUser() user: GatewayUser   (after one of the guards above)
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<GatewayRequest>().user,
);
