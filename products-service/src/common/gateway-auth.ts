import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';

type Headers = Record<string, string | string[] | undefined>;
type GatewayRequest = { headers: Headers };

export function isGatewayKey(value: unknown): boolean {
  const expected = process.env.INTERNAL_API_KEY ?? '';
  if (typeof value !== 'string' || !expected) return false;
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

@Injectable()
export class GatewayGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<GatewayRequest>();
    if (!isGatewayKey(req.headers['x-api-key'])) {
      throw new UnauthorizedException(
        'Call this service through the API Gateway',
      );
    }
    return true;
  }
}

@Injectable()
export class AdminGuard extends GatewayGuard {
  canActivate(context: ExecutionContext): boolean {
    super.canActivate(context);
    const req = context.switchToHttp().getRequest<GatewayRequest>();
    if (!req.headers['x-user-id']) {
      throw new UnauthorizedException('Login required');
    }
    if (req.headers['x-user-role'] !== 'admin') {
      throw new ForbiddenException('Admin access required');
    }
    return true;
  }
}
