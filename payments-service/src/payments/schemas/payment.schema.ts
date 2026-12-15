import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PaymentDocument = HydratedDocument<Payment>;

@Schema({ timestamps: true })
export class Payment {
  @Prop({ required: true })
  orderId: string;

  @Prop({ required: true })
  userId: string;

  @Prop({ required: true, min: 0.01 })
  amount: number;

  @Prop({ default: 'EGP' })
  currency: string;

  @Prop({ required: true, enum: ['card', 'cash', 'wallet'] })
  method: string;

  @Prop({
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending',
  })
  status: string;

  @Prop({ unique: true, sparse: true })
  transactionId?: string;
}

export const PaymentSchema = SchemaFactory.createForClass(Payment);