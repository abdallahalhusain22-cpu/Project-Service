import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import type { Socket } from 'socket.io';

export type GatewayRole = 'customer' | 'agent' | 'admin';

export type GatewayUser = {
  id: string;
  email: string;
  name: string;
  role: GatewayRole;
};

export function isGatewayKey(value: unknown): boolean {
  const expected = process.env.INTERNAL_API_KEY ?? '';
  if (typeof value !== 'string' || !expected) return false;
  const actual = Buffer.from(value);
  const target = Buffer.from(expected);
  return actual.length === target.length && timingSafeEqual(actual, target);
}

export function userFromHeaders(
  headers: Record<string, unknown> | undefined,
): GatewayUser | null {
  if (!headers) return null;
  const id = headers['x-user-id'];
  if (typeof id !== 'string' || !id) return null;

  const rawRole = headers['x-user-role'];
  const role: GatewayRole =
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

export function authenticateSocket(client: Socket): GatewayUser | null {
  if (!isGatewayKey(client.handshake.headers['x-api-key'])) {
    return null;
  }
  return userFromHeaders(client.handshake.headers);
}

@Injectable()
export class GatewayUserGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    if (context.getType() === 'ws') {
      const client = context.switchToWs().getClient<Socket>();
      const user =
        (client.data?.user as GatewayUser | undefined) ??
        authenticateSocket(client);
      if (!user) {
        throw new UnauthorizedException('Authentication required');
      }
      client.data.user = user;
      return true;
    }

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
  (_data: unknown, ctx: ExecutionContext): GatewayUser => {
    if (ctx.getType() === 'ws') {
      return ctx.switchToWs().getClient<Socket>().data.user;
    }
    return ctx.switchToHttp().getRequest().user;
  },
);