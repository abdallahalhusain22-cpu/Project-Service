import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type NotificationOutboxDocument =
  HydratedDocument<NotificationOutbox>;

@Schema({ timestamps: true })
export class NotificationOutbox {
  @Prop({ required: true, unique: true })
  eventId: string;

  @Prop({ required: true })
  paymentTransactionId: string;

  @Prop({ required: true, type: Object })
  payload: Record<string, any>;

  @Prop({
    required: true,
    enum: ['pending', 'processing', 'delivered', 'failed'],
    default: 'pending',
  })
  status: string;

  @Prop({ default: 0 })
  attempts: number;

  @Prop({ default: Date.now })
  nextAttemptAt: Date;

  @Prop()
  lockToken?: string;

  @Prop()
  lastError?: string;

  @Prop()
  deliveredAt?: Date;
}

export const NotificationOutboxSchema =
  SchemaFactory.createForClass(NotificationOutbox);

NotificationOutboxSchema.index({
  status: 1,
  nextAttemptAt: 1,
});