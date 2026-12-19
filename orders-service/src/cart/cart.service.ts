import { Injectable } from '@nestjs/common';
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
    return this.orderModel.findOne({
      userId,
      isPaid: false,
      status: 'pending',
    }).exec();
  }

  async addToCart(userId: string, item: any) {
    let cart = await this.getCart(userId);

    if (!cart) {
      cart = await this.orderModel.create({
        userId,
        items: [],
        totalPrice: 0,
        status: 'pending',
        isPaid: false,
      });
    }

    cart.items.push(item);
    cart.totalPrice = cart.items.reduce(
      (total, product) => total + product.price * product.quantity,
      0,
    );

    return cart.save();
  }

  async clearCart(userId: string) {
    return this.orderModel.findOneAndDelete({
      userId,
      isPaid: false,
      status: 'pending',
    }).exec();
  }
}