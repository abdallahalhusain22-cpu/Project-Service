import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ServiceUnavailableException,
  Optional,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { isValidObjectId, Model } from 'mongoose';
import { Order, OrderDocument } from './order.schema';
import { AnalyticsClient } from './analytics.client';

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name)
    private orderModel: Model<OrderDocument>,
    @Optional()
    private readonly analyticsClient?: AnalyticsClient,
  ) {}

  async create(
    data: { items: { productId: string; quantity: number }[] },
    userId: string,
  ) {
    if (!Array.isArray(data.items) || data.items.length === 0) {
      throw new BadRequestException('Order must contain at least one item');
    }

    const productsUrl = (
      process.env.PRODUCTS_SERVICE_URL ?? 'http://localhost:4003'
    ).replace(/\/+$/, '');
    const headers: Record<string, string> = {};
    if (process.env.INTERNAL_API_KEY) {
      headers['x-api-key'] = process.env.INTERNAL_API_KEY;
    }

    const items = await Promise.all(
      data.items.map(async (item) => {
        if (
          !item.productId ||
          !Number.isInteger(item.quantity) ||
          item.quantity < 1
        ) {
          throw new BadRequestException('Invalid product or quantity');
        }

        let response: Response;

        try {
          response = await fetch(
            `${productsUrl}/products/${encodeURIComponent(item.productId)}`,
            { headers },
          );
        } catch {
          throw new ServiceUnavailableException(
            'Products service is unavailable',
          );
        }

        if (response.status === 404) {
          throw new NotFoundException(
            `Product ${item.productId} not found`,
          );
        }

        if (!response.ok) {
          throw new ServiceUnavailableException(
            'Could not retrieve product details',
          );
        }

        const product = await response.json();

        return {
          productId: String(product._id),
          name: product.name,
          price: Number(product.price),
          quantity: item.quantity,
        };
      }),
    );

    const totalPrice = items.reduce(
      (total, item) => total + item.price * item.quantity,
      0,
    );

    const order = await this.orderModel.create({
      userId,
      items,
      totalPrice,
      status: 'pending',
      isPaid: false,
    });

    void this.analyticsClient?.orderCreated(order);

    return order;
  }

  findAll(userId: string) {
    return this.orderModel
      .find({ userId, status: { $ne: 'cart' } })
      .sort({ createdAt: -1 })
      .exec();
  }

  async findOne(id: string, userId: string) {
    if (!isValidObjectId(id)) {
      throw new NotFoundException('Order not found');
    }

    const order = await this.orderModel
      .findOne({ _id: id, userId, status: { $ne: 'cart' } })
      .exec();

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async findOneInternal(id: string) {
    if (!isValidObjectId(id)) {
      throw new NotFoundException('Order not found');
    }

    const order = await this.orderModel
      .findOne({ _id: id, status: { $ne: 'cart' } })
      .exec();

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async markAsPaid(id: string) {
    if (!isValidObjectId(id)) {
      throw new NotFoundException('Order not found');
    }

    const order = await this.orderModel
      .findOneAndUpdate(
        { _id: id, status: { $ne: 'cart' } },
        {
          $set: {
            isPaid: true,
            status: 'paid',
          },
        },
        {
          new: true,
          runValidators: true,
        },
      )
      .exec();

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    void this.analyticsClient?.orderPaid(order);

    return order;
  }
}
