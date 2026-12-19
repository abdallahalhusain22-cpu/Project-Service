import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type ChatMessageDocument = HydratedDocument<ChatMessage>;

@Schema({ timestamps: true })
export class ChatMessage {
  @Prop({ type: Types.ObjectId, ref: 'ChatRoom', required: true, index: true })
  roomId: Types.ObjectId;

  @Prop({ required: true, trim: true })
  sender: string;

  @Prop({ trim: true })
  senderRole?: 'customer' | 'agent' | 'system';

  @Prop({ required: true, trim: true })
  content: string;
}

export const ChatMessageSchema = SchemaFactory.createForClass(ChatMessage);