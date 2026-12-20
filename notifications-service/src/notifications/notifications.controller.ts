
import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Headers,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';

import { NotificationsService } from './notifications.service';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { ApiKeyGuard } from './guards/api-key.guard';

import {
  GatewayUserGuard,
  CurrentUser,
} from '../common/gateway-user.guard';

import type {
  GatewayUser,
} from '../common/gateway-user.guard';

@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly configService: ConfigService,
  ) {}

  @Post()
  @UseGuards(ApiKeyGuard)
  create(
    @Headers('x-service-secret') secret: string,
    @Body() dto: CreateNotificationDto,
  ) {
    const expectedSecret =
      this.configService.get<string>(
        'NOTIFICATION_SERVICE_SECRET',
      );

    if (
      typeof secret !== 'string' ||
      !secret ||
      !expectedSecret
    ) {
      throw new UnauthorizedException(
        'Invalid service secret',
      );
    }

    const received = Buffer.from(secret);
    const expected = Buffer.from(expectedSecret);

    if (
      received.length !== expected.length ||
      !timingSafeEqual(received, expected)
    ) {
      throw new UnauthorizedException(
        'Invalid service secret',
      );
    }

    return this.notificationsService.create(dto);
  }

  @Get('me')
  @UseGuards(GatewayUserGuard)
  findMyNotifications(
    @CurrentUser() user: GatewayUser,
  ) {
    return this.notificationsService.findByUser(
      user.id,
    );
  }

  @Get('me/unread-count')
  @UseGuards(GatewayUserGuard)
  getUnreadCount(
    @CurrentUser() user: GatewayUser,
  ) {
    return this.notificationsService.getUnreadCount(
      user.id,
    );
  }

  @Patch('me/read-all')
  @UseGuards(GatewayUserGuard)
  markAllAsRead(
    @CurrentUser() user: GatewayUser,
  ) {
    return this.notificationsService.markAllAsRead(
      user.id,
    );
  }

  @Patch('me/:id/read')
  @UseGuards(GatewayUserGuard)
  markAsRead(
    @CurrentUser() user: GatewayUser,
    @Param('id') id: string,
  ) {
    return this.notificationsService.markAsRead(
      id,
      user.id,
    );
  }
}
