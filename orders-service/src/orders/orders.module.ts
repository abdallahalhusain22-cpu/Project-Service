import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { OrdersController } from './orders.controller';
import { InternalOrdersController } from './internal-orders.controller';
import { OrdersService } from './orders.service';
import { AnalyticsClient } from './analytics.client';
import { Order, OrderSchema } from './order.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Order.name, schema: OrderSchema },
    ]),
  ],
  controllers: [
    OrdersController,
    InternalOrdersController,
  ],
  providers: [OrdersService, AnalyticsClient],
  exports: [OrdersService],
})
export class OrdersModule {}