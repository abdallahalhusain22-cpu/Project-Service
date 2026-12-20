import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';

import { OrdersService } from './orders.service';
import {
  CurrentUser,
  LoggedInGuard,
} from '../common/gateway-auth';

import type { GatewayUser } from '../common/gateway-auth';

type CreateOrderRequest = {
  items: {
    productId: string;
    quantity: number;
  }[];
};

@Controller('orders')
@UseGuards(LoggedInGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  create(
    @Body() data: CreateOrderRequest,
    @CurrentUser() user: GatewayUser,
  ) {
    return this.ordersService.create(data, user.id);
  }

  @Get()
  findAll(@CurrentUser() user: GatewayUser) {
    return this.ordersService.findAll(user.id);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @CurrentUser() user: GatewayUser,
  ) {
    return this.ordersService.findOne(id, user.id);
  }
}