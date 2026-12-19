import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';
import type { Role } from '../guards/gateway-user.guard.js';

export type TicketStatus = 'open' | 'solved';

@Schema({
  collection: 'tickets',
  timestamps: true,
  versionKey: false,
  toJSON: {
    virtuals: true,
    transform: (_doc, ret: Record<string, unknown>) => {
      if (ret._id != null) {
        ret.id = String(ret._id);
      }
      delete ret._id;
      return ret;
    },
  },
  toObject: {
    virtuals: true,
    transform: (_doc, ret: Record<string, unknown>) => {
      if (ret._id != null) {
        ret.id = String(ret._id);
      }
      delete ret._id;
      return ret;
    },
  },
})
export class Ticket {
  id?: string;

  @Prop({ type: String, required: true, trim: true, maxlength: 160 })
  title: string;

  @Prop({ type: String, trim: true, maxlength: 4000 })
  description?: string;

  @Prop({ type: String, required: true, index: true })
  ownerId: string;

  @Prop({
    type: String,
    required: true,
    enum: ['open', 'solved'],
    default: 'open',
    index: true,
  })
  status: TicketStatus;

  @Prop({ type: String })
  statusUpdatedBy?: string;

  @Prop({ type: String, enum: ['customer', 'agent', 'admin'] })
  statusUpdatedByRole?: Role;

  @Prop({ type: Date })
  resolvedAt?: Date;

  createdAt?: Date;
  updatedAt?: Date;
}

export type TicketDocument = HydratedDocument<Ticket>;
export const TicketSchema = SchemaFactory.createForClass(Ticket);