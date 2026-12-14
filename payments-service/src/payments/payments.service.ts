import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, isValidObjectId } from 'mongoose';
import { randomUUID } from 'crypto';

import {
  Payment,
  PaymentDocument,
} from './schemas/payment.schema';

import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentWebhookDto } from './dto/payment-webhook.dto';

@Injectable()
export class PaymentsService {
  constructor(
    @InjectModel(Payment.name)
    private readonly paymentModel: Model<PaymentDocument>,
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
    const payment = await this.paymentModel
      .findOneAndUpdate(
        {
          transactionId: webhookDto.transactionId,
          status: 'pending',
        },
        {
          $set: { status: webhookDto.status },
        },
        {
          new: true,
          runValidators: true,
        },
      )
      .exec();

    if (payment) {
      return payment;
    }

    const existingPayment = await this.paymentModel
      .findOne({
        transactionId: webhookDto.transactionId,
      })
      .exec();

    if (!existingPayment) {
      throw new NotFoundException('Transaction not found');
    }

    if (existingPayment.status === webhookDto.status) {
      return existingPayment;
    }

    throw new ConflictException('Payment already processed');
  }
}