import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';

export type Role = 'customer' | 'agent' | 'admin';

export type GatewayUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
};

function isGatewayKey(value: unknown): boolean {
  const expected = process.env.INTERNAL_API_KEY ?? '';
  if (typeof value !== 'string' || !expected) return false;
  const actual = Buffer.from(value);
  const target = Buffer.from(expected);
  return actual.length === target.length && timingSafeEqual(actual, target);
}

function userFromHeaders(
  headers: Record<string, unknown> | undefined,
): GatewayUser | null {
  if (!headers) return null;
  const id = headers['x-user-id'];
  if (typeof id !== 'string' || !id) return null;

  const rawRole = headers['x-user-role'];
  const role: Role =
    rawRole === 'admin' || rawRole === 'agent' ? rawRole : 'customer';

  let name = '';
  if (typeof headers['x-user-name'] === 'string') {
    try {
      name = decodeURIComponent(headers['x-user-name']);
    } catch {
      name = headers['x-user-name'];
    }
  }

  return {
    id,
    email:
      typeof headers['x-user-email'] === 'string' ? headers['x-user-email'] : '',
    name,
    role,
  };
}

@Injectable()
export class GatewayUserGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    if (!isGatewayKey(req.headers?.['x-api-key'])) {
      throw new UnauthorizedException(
        'Call this service through the API Gateway',
      );
    }

    const user = userFromHeaders(req.headers);
    if (!user) {
      throw new UnauthorizedException('Login required');
    }

    req.user = user;
    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): GatewayUser =>
    ctx.switchToHttp().getRequest().user,
);