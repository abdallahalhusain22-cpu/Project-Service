import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { Socket } from 'socket.io';

@Injectable()
export class InternalApiKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expectedKey = process.env.INTERNAL_API_KEY;
    if (!expectedKey) {
      // If you haven't set INTERNAL_API_KEY yet during local dev, allow through.
      // Once set in .env, enforce strict matching.
      return true;
    }

    const contextType = context.getType();
    let providedKey: string | string[] | undefined;

    if (contextType === 'http') {
      const req = context.switchToHttp().getRequest<Request>();
      providedKey = req.headers['x-api-key'];
    } else if (contextType === 'ws') {
      const client = context.switchToWs().getClient<Socket>();
      providedKey = client.handshake.headers['x-api-key'];
    }

    const normalized = Array.isArray(providedKey) ? providedKey[0] : providedKey;
    if (!normalized || normalized !== expectedKey) {
      throw new UnauthorizedException('Invalid or missing internal API key');
    }

    return true;
  }
}