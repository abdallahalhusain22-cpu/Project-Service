import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ChatRoom, ChatRoomDocument } from '../schemas/chat-room.schema.js';
import { ChatMessage, ChatMessageDocument } from '../schemas/chat-message.schema.js';
import { CreateRoomDto, SendMessagePayload } from './dto/chat.dto.js';
import type { GatewayUser } from '../guards/gateway-user.guard.js';

export type AuthenticatedMessageInput = Omit<SendMessagePayload, 'sender' | 'senderRole'> & {
  sender: string;
  senderRole: 'customer' | 'agent' | 'system';
};

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(ChatRoom.name) private roomModel: Model<ChatRoomDocument>,
    @InjectModel(ChatMessage.name) private messageModel: Model<ChatMessageDocument>,
  ) {}

  async createRoom(dto: CreateRoomDto, actor: GatewayUser) {
    const actorLabel = actor.name || actor.email || actor.id;
    const participants = Array.from(
      new Set([...(dto.participants ?? []), actorLabel]),
    );

    return this.roomModel.create({
      ...dto,
      ownerId: actor.id,
      participants,
    });
  }

  async listRooms(actor: GatewayUser) {
    // Customers see only their own rooms. Agents and admins see all rooms.
    const filter = actor.role === 'customer' ? { ownerId: actor.id } : {};
    return this.roomModel.find(filter).sort({ updatedAt: -1 }).exec();
  }

  // Call this before reading from or writing to a room.
  // 404 if the room does not exist, 403 if a customer does not own it.
  async assertRoomAccess(roomId: string, actor: GatewayUser) {
    if (!Types.ObjectId.isValid(roomId)) {
      throw new NotFoundException('Invalid room ID');
    }
    const room = await this.roomModel.findById(roomId).exec();
    if (!room) {
      throw new NotFoundException('Room not found');
    }
    if (actor.role === 'customer' && room.ownerId !== actor.id) {
      throw new ForbiddenException('You cannot open this room');
    }
    return room;
  }

  async getMessages(roomId: string) {
    if (!Types.ObjectId.isValid(roomId)) {
      throw new NotFoundException('Invalid room ID');
    }
    return this.messageModel
      .find({ roomId: new Types.ObjectId(roomId) })
      .sort({ createdAt: 1 })
      .exec();
  }

  async saveMessage(payload: AuthenticatedMessageInput) {
    if (!Types.ObjectId.isValid(payload.roomId)) {
      throw new NotFoundException('Invalid room ID');
    }
    const created = await this.messageModel.create({
      roomId: new Types.ObjectId(payload.roomId),
      sender: payload.sender,
      senderRole: payload.senderRole,
      content: payload.content,
    });

    await this.roomModel.findByIdAndUpdate(payload.roomId, {
      updatedAt: new Date(),
    });

    return created;
  }
}