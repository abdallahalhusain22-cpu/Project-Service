
import {
  Injectable,
  NotFoundException,
  ConflictException,
  ServiceUnavailableException,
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
    return this.paymentModel.find().sort({ createdAt: -1 }).exec();
  }

  async findOne(id: string) {
    if (!isValidObjectId(id)) {
      throw new NotFoundException('Payment not found');
    }

    const payment = await this.paymentModel.findById(id).exec();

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
    let payment: PaymentDocument | null = null;

    try {
      payment = await session.withTransaction(async () => {
        let currentPayment = await this.paymentModel
          .findOneAndUpdate(
            {
              transactionId: webhookDto.transactionId,
              status: 'pending',
            },
            { $set: { status: webhookDto.status } },
            {
              returnDocument: 'after',
              runValidators: true,
              session,
            },
          )
          .exec();

        if (!currentPayment) {
          currentPayment = await this.paymentModel
            .findOne({ transactionId: webhookDto.transactionId })
            .session(session)
            .exec();

          if (!currentPayment) {
            throw new NotFoundException('Transaction not found');
          }

          if (currentPayment.status !== webhookDto.status) {
            throw new ConflictException('Payment already processed');
          }
        }

        const eventId =
          `payment-${webhookDto.transactionId}-${currentPayment.status}`;

        await this.outboxModel.updateOne(
          { eventId },
          {
            $setOnInsert: {
              eventId,
              paymentTransactionId: webhookDto.transactionId,
              payload: {
                userId: currentPayment.userId,
                orderId: currentPayment.orderId,
                transactionId: webhookDto.transactionId,
                amount: currentPayment.amount,
                currency: currentPayment.currency,
                status: currentPayment.status,
              },
              status: 'pending',
              attempts: 0,
              nextAttemptAt: new Date(),
            },
          },
          { upsert: true, session },
        );

        return currentPayment;
      });
    } finally {
      await session.endSession();
    }

    if (payment?.status === 'completed') {
      const baseUrl = (
        process.env.ORDERS_SERVICE_URL || 'http://localhost:4006'
      ).replace(/\/+$/, '');

      const apiKey = process.env.INTERNAL_API_KEY;

      if (!apiKey) {
        throw new ServiceUnavailableException('Missing internal API key');
      }

      const response = await fetch(
        `${baseUrl}/orders/internal/${encodeURIComponent(payment.orderId)}/paid`,
        {
          method: 'PATCH',
          headers: { 'x-api-key': apiKey },
        },
      );

      if (!response.ok) {
        throw new ServiceUnavailableException(
          `Orders Service returned ${response.status}`,
        );
      }
    }

    return payment;
  }
}
