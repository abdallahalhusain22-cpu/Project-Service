
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';

import { timingSafeEqual } from 'node:crypto';

export type GatewayUser = {
  id: string;
  email: string;
  name: string;
  role: 'customer' | 'admin';
};

export function isGatewayKey(value: unknown): boolean {
  const expected = process.env.INTERNAL_API_KEY ?? '';

  if (typeof value !== 'string' || !expected) {
    return false;
  }

  const a = Buffer.from(value);
  const b = Buffer.from(expected);

  return a.length === b.length && timingSafeEqual(a, b);
}

export function userFromHeaders(
  headers: Record<string, unknown>,
): GatewayUser | null {
  const id = headers['x-user-id'];

  if (typeof id !== 'string' || !id.trim()) {
    return null;
  }

  const rawName = headers['x-user-name'] ?? '';
  const rawEmail = headers['x-user-email'] ?? '';

  if (
    typeof rawName !== 'string' ||
    typeof rawEmail !== 'string'
  ) {
    return null;
  }

  let name: string;

  try {
    name = decodeURIComponent(rawName);
  } catch {
    return null;
  }

  return {
    id,
    email: rawEmail,
    name,
    role:
      headers['x-user-role'] === 'admin'
        ? 'admin'
        : 'customer',
  };
}

@Injectable()
export class GatewayUserGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();

    if (!isGatewayKey(req.headers['x-api-key'])) {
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
  (_: unknown, ctx: ExecutionContext) =>
    ctx.switchToHttp().getRequest().user,
);
