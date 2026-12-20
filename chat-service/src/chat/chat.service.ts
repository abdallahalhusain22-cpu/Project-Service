import {ForbiddenException, Injectable, NotFoundException} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ChatRoom, ChatRoomDocument } from '../schemas/chat-room.schema.js';
import {
  ChatMessage,
  ChatMessageDocument,
} from '../schemas/chat-message.schema.js';
import { CreateRoomDto, SendMessagePayload } from './dto/chat.dto.js';
import type { GatewayUser } from '../guards/gateway-user.guard.js';
import { SupportClientService } from './support-client.service.js';

export type AuthenticatedMessageInput = Omit<
  SendMessagePayload,
  'sender' | 'senderRole'
> & {
  sender: string;
  senderRole: 'customer' | 'agent' | 'system';
};

@Injectable()
export class ChatService {
  constructor(
    @InjectModel(ChatRoom.name) private roomModel: Model<ChatRoomDocument>,
    @InjectModel(ChatMessage.name)
    private messageModel: Model<ChatMessageDocument>,
    private readonly supportClient: SupportClientService,
  ) {}

  async createRoom(
    dto: CreateRoomDto,
    actor: GatewayUser,
    authorization?: string,
  ) {
    if (!dto.ticketId) {
      throw new ForbiddenException('Chat rooms must be linked to a ticket');
    }
    return this.getOrCreateRoomByTicket(
      dto.ticketId,
      actor,
      dto.name,
      authorization,
    );
  }

  async getOrCreateRoomByTicket(
    ticketId: string,
    actor: GatewayUser,
    fallbackName?: string,
    authorization?: string,
  ) {
    const ticket = await this.supportClient.assertCanAccessTicket(
      ticketId,
      actor,
      authorization,
    );
    const desiredStatus: 'open' | 'closed' =
      ticket.status === 'solved' ? 'closed' : 'open';
    const actorLabel = actor.name || actor.email || actor.id;

    const existing = await this.roomModel.findOne({ ticketId }).exec();
    if (existing) {
      const updates: Record<string, unknown> = {};
      if (!existing.participants.includes(actorLabel)) {
        updates.$addToSet = { participants: actorLabel };
      }
      if (existing.status !== desiredStatus) {
        updates.$set = { status: desiredStatus };
      }
      if (Object.keys(updates).length > 0) {
        return this.roomModel
          .findByIdAndUpdate(existing._id, updates, { new: true })
          .exec();
      }
      return existing;
    }

    try {
      return await this.roomModel.create({
        name: fallbackName?.trim() || ticket.title || `Ticket ${ticketId}`,
        ticketId,
        participants: [actorLabel],
        status: desiredStatus,
      });
    } catch (err: unknown) {
      // Handle race on the unique sparse ticketId index
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code?: number }).code === 11000
      ) {
        const raced = await this.roomModel.findOne({ ticketId }).exec();
        if (raced) return raced;
      }
      throw err;
    }
  }

  async assertRoomAccess(
    roomId: string,
    actor: GatewayUser,
    options?: { requireWritable?: boolean },
    authorization?: string,
  ) {
    if (!Types.ObjectId.isValid(roomId)) {
      throw new NotFoundException('Invalid room ID');
    }
    const room = await this.roomModel.findById(roomId).exec();
    if (!room) {
      throw new NotFoundException('Room not found');
    }

    if (room.ticketId) {
      const ticket = await this.supportClient.assertCanAccessTicket(
        room.ticketId,
        actor,
        authorization,
      );
      const isClosed = ticket.status === 'solved' || room.status === 'closed';
      if (options?.requireWritable && isClosed) {
        throw new ForbiddenException('Ticket is solved; chat is read-only');
      }
    } else {
      if (
        actor.role !== 'agent' &&
        actor.role !== 'admin' &&
        room.ownerId !== actor.id
      ) {
        throw new ForbiddenException('You do not have access to this room');
      }
      if (options?.requireWritable && room.status === 'closed') {
        throw new ForbiddenException('Chat room is closed');
      }
    }

    return room;
  }

  async listRooms(actor: GatewayUser, authorization?: string) {
    const rooms = await this.roomModel.find().sort({ updatedAt: -1 }).exec();
    if (actor.role === 'agent' || actor.role === 'admin') {
      return rooms;
    }

    const checks = await Promise.all(
      rooms.map(async (room) => {
        if (!room.ticketId) return null;
        try {
          await this.supportClient.assertCanAccessTicket(
            room.ticketId,
            actor,
            authorization,
          );
          return room;
        } catch {
          return null;
        }
      }),
    );

    return checks.flatMap((room) => (room ? [room] : []));
  }

  async getMessages(
    roomId: string,
    actor?: GatewayUser,
    authorization?: string,
  ) {
    if (!Types.ObjectId.isValid(roomId)) {
      throw new NotFoundException('Invalid room ID');
    }
    if (actor) {
      await this.assertRoomAccess(roomId, actor, undefined, authorization);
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

    await this.roomModel
      .findByIdAndUpdate(
        payload.roomId,
        { $set: { updatedAt: new Date() } },
        { timestamps: false },
      )
      .exec();

    return created;
  }

  async syncRoomStatusByTicket(
    ticketId: string,
    status: 'open' | 'closed',
    actor: GatewayUser,
    authorization?: string,
  ) {
    await this.supportClient.assertCanAccessTicket(
      ticketId,
      actor,
      authorization,
    );

    return this.roomModel
      .findOneAndUpdate({ ticketId }, { $set: { status } }, { new: true })
      .exec();
  }
}