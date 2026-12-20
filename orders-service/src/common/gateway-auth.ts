
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';

type Headers = Record<string, string | string[] | undefined>;

export type GatewayUser = {
  id: string;
  email: string;
  name: string;
  role: 'customer' | 'admin';
};

type GatewayRequest = {
  headers: Headers;
  user?: GatewayUser | null;
};

function isGatewayKey(value: unknown): boolean {
  const expected = process.env.INTERNAL_API_KEY;

  if (typeof value !== 'string' || !expected) return false;

  const received = Buffer.from(value);
  const key = Buffer.from(expected);

  return received.length === key.length && timingSafeEqual(received, key);
}

@Injectable()
export class LoggedInGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<GatewayRequest>();

    if (!isGatewayKey(req.headers['x-api-key'])) {
      throw new UnauthorizedException('Call this service through the API Gateway');
    }

    const id = req.headers['x-user-id'];

    if (typeof id !== 'string' || !id) {
      throw new UnauthorizedException('Login required');
    }

    let name = String(req.headers['x-user-name'] ?? '');

    try {
      name = decodeURIComponent(name);
    } catch {}

    req.user = {
      id,
      email: String(req.headers['x-user-email'] ?? ''),
      name,
      role: req.headers['x-user-role'] === 'admin' ? 'admin' : 'customer',
    };

    return true;
  }
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<GatewayRequest>().user,
);
