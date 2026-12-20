
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Headers,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
  HttpCode,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'crypto';

import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentWebhookDto } from './dto/payment-webhook.dto';

import {
  GatewayUserGuard,
  CurrentUser,
} from '../common/gateway-user.guard';

import type {
  GatewayUser,
} from '../common/gateway-user.guard';

import { ResponseInterceptor } from '../common/interceptors/response.interceptor';

@Controller('payments')
@UseInterceptors(ResponseInterceptor)
export class PaymentsController {
  constructor(
    private readonly paymentsService: PaymentsService,
    private readonly configService: ConfigService,
  ) {}

  @Post()
  @UseGuards(GatewayUserGuard)
  create(
    @Body() createPaymentDto: CreatePaymentDto,
    @CurrentUser() user: GatewayUser,
  ) {
    return this.paymentsService.createForOrder(
      createPaymentDto,
      user,
    );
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
      throw new UnauthorizedException(
        'Invalid webhook secret',
      );
    }

    const received = Buffer.from(secret);
    const expected = Buffer.from(expectedSecret);

    if (
      received.length !== expected.length ||
      !timingSafeEqual(received, expected)
    ) {
      throw new UnauthorizedException(
        'Invalid webhook secret',
      );
    }

    return this.paymentsService.handleWebhook(webhookDto);
  }

  @Get()
  @UseGuards(GatewayUserGuard)
  findAll(@CurrentUser() user: GatewayUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Admin access required',
      );
    }

    return this.paymentsService.findAll();
  }

  @Get('me')
  @UseGuards(GatewayUserGuard)
  findMyPayments(@CurrentUser() user: GatewayUser) {
    return this.paymentsService.findByUser(user.id);
  }

  @Get(':id')
  @UseGuards(GatewayUserGuard)
  async findOne(
    @Param('id') id: string,
    @CurrentUser() user: GatewayUser,
  ) {
    const payment =
      await this.paymentsService.findOne(id);

    if (
      user.role !== 'admin' &&
      payment.userId !== user.id
    ) {
      throw new NotFoundException(
        'Payment not found',
      );
    }

    return payment;
  }
}
