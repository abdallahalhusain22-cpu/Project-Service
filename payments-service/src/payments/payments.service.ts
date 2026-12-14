import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';

import {
  InjectModel,
  InjectConnection,
} from '@nestjs/mongoose';

import {
  Model,
  Connection,
  isValidObjectId,
} from 'mongoose';

import { randomUUID } from 'crypto';

import {
  Payment,
  PaymentDocument,
} from './schemas/payment.schema';

import {
  NotificationOutbox,
  NotificationOutboxDocument,
} from './schemas/notification-outbox.schema';

import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentWebhookDto } from './dto/payment-webhook.dto';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectModel(Payment.name)
    private readonly paymentModel: Model<PaymentDocument>,

    @InjectModel(NotificationOutbox.name)
    private readonly outboxModel: Model<NotificationOutboxDocument>,

    @InjectConnection()
    private readonly connection: Connection,
  ) {}

  async create(createPaymentDto: CreatePaymentDto) {
    const payment = new this.paymentModel({
      ...createPaymentDto,
      currency: 'EGP',
      status: 'pending',
      transactionId: randomUUID(),
    });

    return payment.save();
  }

  async findAll() {
    return this.paymentModel
      .find()
      .sort({ createdAt: -1 })
      .exec();
  }

  async findOne(id: string) {
    if (!isValidObjectId(id)) {
      throw new NotFoundException('Payment not found');
    }

    const payment = await this.paymentModel
      .findById(id)
      .exec();

    if (!payment) {
      throw new NotFoundException('Payment not found');
    }

    return payment;
  }

  async findByUser(userId: string) {
    return this.paymentModel
      .find({ userId })
      .sort({ createdAt: -1 })
      .exec();
  }

  async handleWebhook(webhookDto: PaymentWebhookDto) {
    const session = await this.connection.startSession();

    try {
      return await session.withTransaction(async () => {
        let payment = await this.paymentModel
          .findOneAndUpdate(
            {
              transactionId: webhookDto.transactionId,
              status: 'pending',
            },
            {
              $set: {
                status: webhookDto.status,
              },
            },
            {
              returnDocument: 'after',
              runValidators: true,
              session,
            },
          )
          .exec();

        if (!payment) {
          payment = await this.paymentModel
            .findOne({
              transactionId: webhookDto.transactionId,
            })
            .session(session)
            .exec();

          if (!payment) {
            throw new NotFoundException(
              'Transaction not found',
            );
          }

          if (payment.status !== webhookDto.status) {
            throw new ConflictException(
              'Payment already processed',
            );
          }
        }

        const eventId =
          `payment-${webhookDto.transactionId}-${payment.status}`;

        await this.outboxModel.updateOne(
          { eventId },
          {
            $setOnInsert: {
              eventId,

              paymentTransactionId:
                webhookDto.transactionId,

              payload: {
                userId: payment.userId,
                orderId: payment.orderId,
                transactionId: webhookDto.transactionId,
                amount: payment.amount,
                currency: payment.currency,
                status: payment.status,
              },

              status: 'pending',
              attempts: 0,
              nextAttemptAt: new Date(),
            },
          },
          {
            upsert: true,
            session,
          },
        );

        return payment;
      });
    } finally {
      await session.endSession();
    }
  }
}