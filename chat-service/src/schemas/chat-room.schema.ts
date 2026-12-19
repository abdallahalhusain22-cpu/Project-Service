import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ChatRoomDocument = HydratedDocument<ChatRoom>;

@Schema({ timestamps: true })
export class ChatRoom {
  @Prop({ required: true, trim: true })
  name: string;

  // User id (x-user-id) of whoever created the room. A customer can only open rooms they own.
  @Prop({ type: String, index: true })
  ownerId?: string;

  @Prop({ trim: true })
  ticketId?: string;

  @Prop({ type: [String], default: [] })
  participants: string[];

  @Prop({ default: 'open', enum: ['open', 'closed'] })
  status: 'open' | 'closed';
}

export const ChatRoomSchema = SchemaFactory.createForClass(ChatRoom);