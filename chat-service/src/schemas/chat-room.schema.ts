import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ChatRoomDocument = HydratedDocument<ChatRoom>;

@Schema({ timestamps: true })
export class ChatRoom {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ trim: true })
  ticketId?: string;

  @Prop({ type: [String], default: [] })
  participants: string[];

  @Prop({ default: 'open', enum: ['open', 'closed'] })
  status: 'open' | 'closed';
}

export const ChatRoomSchema = SchemaFactory.createForClass(ChatRoom);