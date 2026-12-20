import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order, OrderDocument } from '../orders/order.schema';

@Injectable()
export class CartService {
  constructor(
    @InjectModel(Order.name)
    private orderModel: Model<OrderDocument>,
  ) {}

  getCart(userId: string) {
    return this.orderModel
      .findOne({
        userId,
        isPaid: false,
        status: 'cart',
      })
      .exec();
  }

  async addToCart(
    userId: string,
    item: { productId: string; quantity: number },
  ) {
    if (
      !item.productId ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1
    ) {
      throw new BadRequestException('Invalid product or quantity');
    }

    const productsUrl = (
      process.env.PRODUCTS_SERVICE_URL ?? 'http://localhost:4003'
    ).replace(/\/+$/, '');
    const headers: Record<string, string> = {};
    if (process.env.INTERNAL_API_KEY) {
      headers['x-api-key'] = process.env.INTERNAL_API_KEY;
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
      throw new NotFoundException('Product not found');
    }

    if (!response.ok) {
      throw new ServiceUnavailableException(
        'Could not retrieve product details',
      );
    }

    const product = await response.json();

    let cart = await this.getCart(userId);

    if (!cart) {
      cart = await this.orderModel.create({
        userId,
        items: [],
        totalPrice: 0,
        status: 'cart',
        isPaid: false,
      });
    }

    const existingItem = cart.items.find(
      (entry) => entry.productId === String(product._id),
    );

    if (existingItem) {
      existingItem.quantity += item.quantity;
    } else {
      cart.items.push({
        productId: String(product._id),
        name: product.name,
        price: Number(product.price),
        quantity: item.quantity,
      });
    }

    cart.totalPrice = cart.items.reduce(
      (total, entry) => total + entry.price * entry.quantity,
      0,
    );

    return cart.save();
  }

  async clearCart(userId: string) {
    return this.orderModel
      .findOneAndDelete({
        userId,
        isPaid: false,
        status: 'cart',
      })
      .exec();
  }
}
