import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Headers,
  UnauthorizedException,
  HttpCode,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentWebhookDto } from './dto/payment-webhook.dto';
import { ApiKeyGuard } from './guards/api-key.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';

@Controller('payments')
@UseInterceptors(ResponseInterceptor)
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly configService: ConfigService,
  ) {}

  @Post()
  @UseGuards(ApiKeyGuard)
  create(@Body() createPaymentDto: CreatePaymentDto) {
    return this.paymentsService.create(createPaymentDto);
  }

  @Post('webhook')
  @HttpCode(200)
  handleWebhook(
    @Headers('x-webhook-secret') secret: string,
    @Body() webhookDto: PaymentWebhookDto,
  ) {
    const expectedSecret = this.configService.get<string>(
      'PAYMENT_WEBHOOK_SECRET',
    );

    if (
      typeof secret !== 'string' ||
      !secret ||
      !expectedSecret
    ) {
      throw new UnauthorizedException('Invalid webhook secret');
    }

    const received = Buffer.from(secret);
    const expected = Buffer.from(expectedSecret);

    if (
      received.length !== expected.length ||
      !timingSafeEqual(received, expected)
    ) {
      throw new UnauthorizedException('Invalid webhook secret');
    }

    return this.paymentsService.handleWebhook(webhookDto);
  }

  @Get()
  @UseGuards(ApiKeyGuard)
  findAll() {
    return this.paymentsService.findAll();
  }

  @Get('user/:userId')
  @UseGuards(ApiKeyGuard)
  findByUser(@Param('userId') userId: string) {
    return this.paymentsService.findByUser(userId);
  }

  @Get(':id')
  @UseGuards(ApiKeyGuard)
  findOne(@Param('id') id: string) {
    return this.paymentsService.findOne(id);
  }
}