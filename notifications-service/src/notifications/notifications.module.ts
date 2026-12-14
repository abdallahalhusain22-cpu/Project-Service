import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';

import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { NotificationsGateway } from './notifications.gateway';
import { ApiKeyGuard } from './guards/api-key.guard';

import {
  Notification,
  NotificationSchema,
} from './schemas/notification.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Notification.name,
        schema: NotificationSchema,
      },
    ]),
  ],

  controllers: [NotificationsController],

  providers: [
    NotificationsService,
    NotificationsGateway,
    ApiKeyGuard,
  ],

  exports: [NotificationsService],
})
export class NotificationsModule {}