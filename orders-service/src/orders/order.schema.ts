import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type OrderDocument = HydratedDocument<Order>;

@Schema({ timestamps: true })
export class Order {
  @Prop({ required: true })
  userId: string;

  @Prop({
    type: [
      {
        productId: String,
        name: String,
        price: Number,
        quantity: Number,
      },
    ],
    required: true,
  })
  items: {
    productId: string;
    name: string;
    price: number;
    quantity: number;
  }[];

  @Prop({ required: true, min: 0 })
  totalPrice: number;

  @Prop({ default: 'pending' })
  status: string;

  @Prop({ default: false })
  isPaid: boolean;
}

export const OrderSchema = SchemaFactory.createForClass(Order);