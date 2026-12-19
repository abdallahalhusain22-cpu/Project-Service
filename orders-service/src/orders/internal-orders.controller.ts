import {
  Controller,
  Patch,
  Param,
  Headers,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { OrdersService } from './orders.service';

@Controller('orders/internal')
export class InternalOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Patch(':id/paid')
  markAsPaid(
    @Param('id') id: string,
    @Headers('x-api-key') apiKey: string,
  ) {
    const expectedKey = process.env.INTERNAL_API_KEY;

    if (!apiKey || !expectedKey) {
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

    return this.ordersService.markAsPaid(id);
  }
}
