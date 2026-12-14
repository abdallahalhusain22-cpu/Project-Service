import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model, isValidObjectId } from 'mongoose';

import {
  Notification,
  NotificationDocument,
} from './schemas/notification.schema';

import { CreateNotificationDto } from './dto/create-notification.dto';
import { NotificationsGateway } from './notifications.gateway';

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,

    private readonly notificationsGateway: NotificationsGateway,
  ) {}

  async create(dto: CreateNotificationDto) {
    let notification: NotificationDocument;

    if (!dto.eventId) {
      notification =
        await this.notificationModel.create(dto);
    } else {
      try {
        const result = await this.notificationModel
          .findOneAndUpdate(
            { eventId: dto.eventId },
            {
              $setOnInsert: {
                ...dto,
                isRead: false,
                createdAt: new Date(),
                updatedAt: new Date(),
              },
            },
            {
              upsert: true,
              new: true,
              runValidators: true,
              timestamps: false,
              includeResultMetadata: true,
            },
          )
          .exec();

        if (!result.value) {
          throw new Error(
            'Failed to create notification',
          );
        }

        notification = result.value;

        if (result.lastErrorObject?.updatedExisting) {
          return notification;
        }
      } catch (error) {
        if (
          (error as { code?: number }).code === 11000
        ) {
          const existing = await this.notificationModel
            .findOne({ eventId: dto.eventId })
            .exec();

          if (existing) {
            return existing;
          }
        }

        throw error;
      }
    }

    this.notificationsGateway.sendNotification(
      notification.userId,
      notification,
    );

    await this.broadcastUnreadCount(
      notification.userId,
    );

    return notification;
  }

  async findByUser(userId: string) {
    return this.notificationModel
      .find({ userId })
      .sort({ createdAt: -1 })
      .exec();
  }

  async getUnreadCount(userId: string) {
    const count = await this.notificationModel
      .countDocuments({
        userId,
        isRead: false,
      })
      .exec();

    return { count };
  }

  async markAsRead(id: string, userId: string) {
    if (!isValidObjectId(id)) {
      throw new NotFoundException(
        'Notification not found',
      );
    }

    const notification = await this.notificationModel
      .findOneAndUpdate(
        { _id: id, userId },
        { $set: { isRead: true } },
        { new: true },
      )
      .exec();

    if (!notification) {
      throw new NotFoundException(
        'Notification not found',
      );
    }

    await this.broadcastUnreadCount(userId);

    return notification;
  }

  async markAllAsRead(userId: string) {
    const result = await this.notificationModel
      .updateMany(
        { userId, isRead: false },
        { $set: { isRead: true } },
      )
      .exec();

    await this.broadcastUnreadCount(userId);

    return {
      modifiedCount: result.modifiedCount,
    };
  }

  private async broadcastUnreadCount(
    userId: string,
  ) {
    const { count } =
      await this.getUnreadCount(userId);

    this.notificationsGateway.sendUnreadCount(
      userId,
      count,
    );
  }
}