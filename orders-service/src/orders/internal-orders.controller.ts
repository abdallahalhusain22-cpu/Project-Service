import {
  Controller,
  Get,
  Patch,
  Param,
  Headers,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { OrdersService } from './orders.service';

function matchesSecret(value: unknown, expected: string | undefined): boolean {
  if (typeof value !== 'string' || !value || !expected) {
    return false;
  }
  const received = Buffer.from(value);
  const expectedBuf = Buffer.from(expected);
  return (
    received.length === expectedBuf.length &&
    timingSafeEqual(received, expectedBuf)
  );
}

@Controller('orders/internal')
export class InternalOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  private assertTrustedService(apiKey?: string, serviceSecret?: string) {
    if (!matchesSecret(apiKey, process.env.INTERNAL_API_KEY)) {
      throw new UnauthorizedException('Invalid API key');
    }
    if (!matchesSecret(serviceSecret, process.env.ORDERS_SERVICE_SECRET)) {
      throw new UnauthorizedException('Invalid service secret');
    }
  }

  @Get(':id')
  findOneInternal(
    @Param('id') id: string,
    @Headers('x-api-key') apiKey?: string,
    @Headers('x-service-secret') serviceSecret?: string,
  ) {
    this.assertTrustedService(apiKey, serviceSecret);
    return this.ordersService.findOneInternal(id);
  }

  @Patch(':id/paid')
  markAsPaid(
    @Param('id') id: string,
    @Headers('x-api-key') apiKey?: string,
    @Headers('x-service-secret') serviceSecret?: string,
  ) {
    this.assertTrustedService(apiKey, serviceSecret);
    return this.ordersService.markAsPaid(id);
  }
}
