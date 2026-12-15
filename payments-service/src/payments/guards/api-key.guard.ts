import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(
    private readonly configService: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();

    const apiKey = request.headers['x-api-key'];

    const expectedKey = this.configService.get<string>(
      'INTERNAL_API_KEY',
    );

    if (
      typeof apiKey !== 'string' ||
      !apiKey ||
      !expectedKey
    ) {
      throw new UnauthorizedException('Invalid API key');
    }

    const received = Buffer.from(apiKey);
    const expected = Buffer.from(expectedKey);

    if (
      received.length !== expected.length ||
      !timingSafeEqual(received, expected)
    ) {
      throw new UnauthorizedException('Invalid API key');
    }

    return true;
  }
}