
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { ApiKeyGuard } from './guards/api-key.guard';

import { GatewayUserGuard } from '../common/gateway-user.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';

import { NotificationsClient } from './clients/notifications.client';
import { NotificationOutboxWorker } from './workers/notification-outbox.worker';

import {
  Payment,
  PaymentSchema,
} from './schemas/payment.schema';

import {
  NotificationOutbox,
  NotificationOutboxSchema,
} from './schemas/notification-outbox.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Payment.name,
        schema: PaymentSchema,
      },
      {
        name: NotificationOutbox.name,
        schema: NotificationOutboxSchema,
      },
    ]),
  ],

  controllers: [PaymentsController],

  providers: [
    PaymentsService,
    ApiKeyGuard,
    GatewayUserGuard,
    ResponseInterceptor,
    NotificationsClient,
    NotificationOutboxWorker,
  ],
})
export class PaymentsModule {}
