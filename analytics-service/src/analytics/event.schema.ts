import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export const EVENT_TYPES = ['order.created', 'order.paid', 'review.created'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export type SoldItem = { productId: string; name: string; price: number; quantity: number };

// Collection "events" in the analytics database. Every number on the dashboard is calculated
// from these events, so this service never reads the orders database.
@Schema({ collection: 'events', timestamps: { createdAt: true, updatedAt: false }, versionKey: false })
export class ShopEvent {
  // Chosen by the sender, for example "order.paid-<orderId>". Sending the same event twice
  // (a retry) is saved once, so a sale is never counted two times.
  @Prop({ type: String, required: true, unique: true })
  eventId: string;

  @Prop({ type: String, required: true, enum: EVENT_TYPES })
  type: EventType;

  // order.created and order.paid
  @Prop({ type: String })
  orderId?: string;

  @Prop({ type: Number, min: 0 })
  amount?: number;

  @Prop({ type: [{ _id: false, productId: String, name: String, price: Number, quantity: Number }], default: undefined })
  items?: SoldItem[];

  // review.created
  @Prop({ type: String })
  productId?: string;

  @Prop({ type: String })
  productName?: string;

  @Prop({ type: String })
  userName?: string;

  @Prop({ type: Number, min: 1, max: 5 })
  rating?: number;

  createdAt?: Date;
}

export type ShopEventDocument = HydratedDocument<ShopEvent>;
export const ShopEventSchema = SchemaFactory.createForClass(ShopEvent);
ShopEventSchema.index({ type: 1, createdAt: -1 });
