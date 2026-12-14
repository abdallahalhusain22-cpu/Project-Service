import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { randomUUID } from 'crypto';

import {
  NotificationOutbox,
  NotificationOutboxDocument,
} from '../schemas/notification-outbox.schema';

import { NotificationsClient } from '../clients/notifications.client';

@Injectable()
export class NotificationOutboxWorker {
  private readonly logger = new Logger(
    NotificationOutboxWorker.name,
  );

  private running = false;
  private readonly maxAttempts = 5;

  constructor(
    @InjectModel(NotificationOutbox.name)
    private readonly outboxModel: Model<NotificationOutboxDocument>,

    private readonly notificationsClient: NotificationsClient,
  ) {}

  @Interval(5000)
  async processPendingNotifications() {
    if (this.running) {
      return;
    }

    this.running = true;

    try {
      const now = new Date();

      await this.outboxModel.updateMany(
        {
          status: 'processing',
          nextAttemptAt: { $lte: now },
          attempts: { $gte: this.maxAttempts },
        },
        {
          $set: {
            status: 'failed',
            lastError: 'Retry limit reached',
          },
          $unset: { lockToken: 1 },
        },
      );

      const lockToken = randomUUID();

      const job = await this.outboxModel
        .findOneAndUpdate(
          {
            status: { $in: ['pending', 'processing'] },
            nextAttemptAt: { $lte: now },
            attempts: { $lt: this.maxAttempts },
          },
          {
            $set: {
              status: 'processing',
              lockToken,
              nextAttemptAt: new Date(
                Date.now() + 60000,
              ),
            },
            $inc: { attempts: 1 },
          },
          {
            returnDocument: 'after',
            sort: { nextAttemptAt: 1 },
          },
        )
        .exec();

      if (!job) {
        return;
      }

      const filter = {
        _id: job._id,
        lockToken,
      };

      const payload = job.payload;

      const delivered =
        await this.notificationsClient
          .sendPaymentNotification({
            userId: payload.userId,
            orderId: payload.orderId,
            transactionId: payload.transactionId,
            amount: payload.amount,
            currency: payload.currency,
            status: payload.status,
          });

      if (delivered) {
        await this.outboxModel.updateOne(
          filter,
          {
            $set: {
              status: 'delivered',
              deliveredAt: new Date(),
            },
            $unset: {
              lastError: 1,
              lockToken: 1,
            },
          },
        );

        this.logger.log(
          `Notification delivered: ${job.eventId}`,
        );

        return;
      }

      const exhausted =
        job.attempts >= this.maxAttempts;

      const delay =
        5000 * Math.pow(2, job.attempts - 1);

      await this.outboxModel.updateOne(
        filter,
        {
          $set: {
            status: exhausted ? 'failed' : 'pending',
            nextAttemptAt: new Date(
              Date.now() + delay,
            ),
            lastError: 'Notification delivery failed',
          },
          $unset: { lockToken: 1 },
        },
      );

      this.logger.warn(
        `Notification attempt ${job.attempts} failed: ${job.eventId}`,
      );
    } catch {
      this.logger.error(
        'Outbox processing failed',
      );
    } finally {
      this.running = false;
    }
  }
}