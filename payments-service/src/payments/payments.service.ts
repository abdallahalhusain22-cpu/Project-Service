import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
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
import type { GatewayUser } from '../common/gateway-user.guard';

type InternalOrder = {
  _id?: string;
  id?: string;
  userId: string;
  totalPrice: number;
  status: string;
  isPaid: boolean;
};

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

  private getOrdersServiceConfig() {
    const baseUrl = (
      process.env.ORDERS_SERVICE_URL || 'http://localhost:4006'
    ).replace(/\/+$/, '');
    const apiKey = process.env.INTERNAL_API_KEY;
    const serviceSecret = process.env.ORDERS_SERVICE_SECRET;

    if (!apiKey || !serviceSecret) {
      throw new ServiceUnavailableException(
        'Orders service credentials are not configured',
      );
    }

    return { baseUrl, apiKey, serviceSecret };
  }

  async createForOrder(
    dto: CreatePaymentDto,
    user: Pick<GatewayUser, 'id' | 'role'>,
  ) {
    const { baseUrl, apiKey, serviceSecret } =
      this.getOrdersServiceConfig();

    let response: Response;
    try {
      response = await fetch(
        `${baseUrl}/orders/internal/${encodeURIComponent(dto.orderId)}`,
        {
          headers: {
            'x-api-key': apiKey,
            'x-service-secret': serviceSecret,
          },
          signal: AbortSignal.timeout(5000),
        },
      );
    } catch {
      throw new ServiceUnavailableException(
        'Orders Service is unavailable',
      );
    }

    if (response.status === 404) {
      throw new NotFoundException('Order not found');
    }

    if (!response.ok) {
      throw new ServiceUnavailableException(
        `Orders Service returned ${response.status}`,
      );
    }

    const order = (await response.json()) as InternalOrder;

    if (user.role !== 'admin' && order.userId !== user.id) {
      throw new ForbiddenException(
        'You can only pay for your own order',
      );
    }

    if (order.isPaid || order.status === 'paid') {
      throw new ConflictException('Order is already paid');
    }

    const amount = Number(order.totalPrice);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException(
        'Order total must be greater than zero',
      );
    }

    const payment = new this.paymentModel({
      orderId: dto.orderId,
      userId: order.userId,
      amount,
      method: dto.method,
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
      const { baseUrl, apiKey, serviceSecret } =
        this.getOrdersServiceConfig();

      const response = await fetch(
        `${baseUrl}/orders/internal/${encodeURIComponent(payment.orderId)}/paid`,
        {
          method: 'PATCH',
          headers: {
            'x-api-key': apiKey,
            'x-service-secret': serviceSecret,
          },
          signal: AbortSignal.timeout(5000),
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
