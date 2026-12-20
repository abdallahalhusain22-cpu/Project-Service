import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { env } from '../env.js';

// The API Gateway checks the JWT and sends us who the user is (see docs/auth.md):
//   x-api-key   = INTERNAL_API_KEY (proves the request came through the gateway)
//   x-user-id, x-user-role, ...    (only when logged in)

type Headers = Record<string, string | string[] | undefined>;
type GatewayRequest = { headers: Headers };

function sameSecret(value: unknown, expected: string): boolean {
  if (typeof value !== 'string') return false;
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const headersOf = (context: ExecutionContext) => context.switchToHttp().getRequest<GatewayRequest>().headers;

// Guard: the request must come through the API Gateway (guests allowed).
@Injectable()
export class GatewayGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (!sameSecret(headersOf(context)['x-api-key'], env.internalApiKey)) {
      throw new UnauthorizedException('Call this service through the API Gateway');
    }
    return true;
  }
}

// Guard: through the API Gateway AND logged in as an admin. Also works on the SSE route.
@Injectable()
export class AdminGuard extends GatewayGuard {
  canActivate(context: ExecutionContext): boolean {
    super.canActivate(context);
    const headers = headersOf(context);
    if (!headers['x-user-id']) throw new UnauthorizedException('Login required');
    if (headers['x-user-role'] !== 'admin') throw new ForbiddenException('Admin access required');
    return true;
  }
}

// Guard: the caller is one of our own services.
// The gateway adds x-api-key to EVERY request, even a guest's, so that key alone would let anybody
// send fake sales through /api/analytics/events. x-service-secret is only known by our services.
@Injectable()
export class ServiceGuard extends GatewayGuard {
  canActivate(context: ExecutionContext): boolean {
    super.canActivate(context);
    if (!sameSecret(headersOf(context)['x-service-secret'], env.serviceSecret)) {
      throw new UnauthorizedException('Only our services can send events');
    }
    return true;
  }
}
