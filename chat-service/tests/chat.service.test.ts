import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { ChatService } from '../src/chat/chat.service.js';
import type { GatewayUser } from '../src/guards/gateway-user.guard.js';

type MockRoom = {
  _id?: Types.ObjectId | string;
  ownerId?: string;
  ticketId?: string;
  status?: 'open' | 'closed';
  participants?: string[];
};

function createRoomModel(
  room: MockRoom | null = null,
  roomsList: MockRoom[] = [],
) {
  return {
    create: vi.fn(async (doc) => ({ _id: new Types.ObjectId(), ...doc })),
    find: vi.fn(() => ({
      sort: vi.fn(() => ({
        exec: vi.fn(async () => roomsList),
      })),
    })),
    findOne: vi.fn(() => ({ exec: vi.fn(async () => null) })),
    findById: vi.fn(() => ({ exec: vi.fn(async () => room) })),
    findByIdAndUpdate: vi.fn(() => ({ exec: vi.fn(async () => room) })),
    findOneAndUpdate: vi.fn(() => ({ exec: vi.fn(async () => room) })),
  };
}

function createMessageModel() {
  return {
    find: vi.fn(() => ({
      sort: vi.fn(() => ({
        exec: vi.fn(async () => []),
      })),
    })),
    create: vi.fn(async (doc) => ({ _id: new Types.ObjectId(), ...doc })),
  };
}

function createSupportClient(
  tickets: Record<string, { id: string; title: string; ownerId: string; status: 'open' | 'solved' }> = {},
) {
  return {
    assertCanAccessTicket: vi.fn(async (ticketId: string, actor: GatewayUser) => {
      const ticket = tickets[ticketId];
      if (!ticket) {
        throw new NotFoundException('Ticket not found');
      }
      if (
        actor.role !== 'agent' &&
        actor.role !== 'admin' &&
        ticket.ownerId !== actor.id
      ) {
        throw new ForbiddenException('You do not have access to this ticket');
      }
      return ticket;
    }),
  };
}

describe('ChatService', () => {
  const actor: GatewayUser = {
    id: 'user-1',
    email: 'student@msa.edu',
    name: 'Mona',
    role: 'customer',
  };

  it('refuses creating a room without a ticketId and provisions a ticket room when valid', async () => {
    const roomModel = createRoomModel();
    const messageModel = createMessageModel();
    const supportClient = createSupportClient({
      't-1': { id: 't-1', title: 'Login help', ownerId: 'user-1', status: 'open' },
    });
    const service = new ChatService(
      roomModel as never,
      messageModel as never,
      supportClient as never,
    );

    await expect(service.createRoom({ name: 'Help' }, actor)).rejects.toThrow(
      ForbiddenException,
    );

    await service.createRoom({ name: 'Help', ticketId: 't-1' }, actor);

    expect(roomModel.create).toHaveBeenCalledWith({
      name: 'Help',
      ticketId: 't-1',
      participants: ['Mona'],
      status: 'open',
    });
  });

  it('lists only own ticket rooms for a customer and all rooms for staff', async () => {
    const rooms: MockRoom[] = [
      { _id: 'r1', ticketId: 't-1' },
      { _id: 'r2', ticketId: 't-2' },
      { _id: 'r3' },
    ];
    const roomModel = createRoomModel(null, rooms);
    const supportClient = createSupportClient({
      't-1': { id: 't-1', title: 'Mine', ownerId: 'user-1', status: 'open' },
      't-2': { id: 't-2', title: 'Other', ownerId: 'user-2', status: 'open' },
    });
    const service = new ChatService(
      roomModel as never,
      createMessageModel() as never,
      supportClient as never,
    );

    const customerRooms = await service.listRooms(actor);
    expect(customerRooms).toEqual([{ _id: 'r1', ticketId: 't-1' }]);

    const agentRooms = await service.listRooms({ ...actor, role: 'agent' });
    expect(agentRooms).toHaveLength(3);

    const adminRooms = await service.listRooms({ ...actor, role: 'admin' });
    expect(adminRooms).toHaveLength(3);
  });

  it('lets the ticket owner and staff into a room and refuses other customers', async () => {
    const roomId = new Types.ObjectId().toHexString();
    const tickets = {
      't-open': { id: 't-open', title: 'Open', ownerId: 'user-1', status: 'open' as const },
      't-solved': { id: 't-solved', title: 'Solved', ownerId: 'user-1', status: 'solved' as const },
    };
    const check = (
      room: MockRoom | null,
      user: Partial<GatewayUser>,
      options?: { requireWritable?: boolean },
      id = roomId,
    ) =>
      new ChatService(
        createRoomModel(room) as never,
        createMessageModel() as never,
        createSupportClient(tickets) as never,
      ).assertRoomAccess(id, { ...actor, ...user }, options);

    await expect(check({ ticketId: 't-open', status: 'open' }, {})).resolves.toBeTruthy();
    await expect(check({ ticketId: 't-open', status: 'open' }, { id: 'a1', role: 'agent' })).resolves.toBeTruthy();
    await expect(check({ ticketId: 't-open', status: 'open' }, { id: 'a2', role: 'admin' })).resolves.toBeTruthy();
    await expect(check({ ticketId: 't-open', status: 'open' }, { id: 'user-2' })).rejects.toThrow(ForbiddenException);
    await expect(check({ ticketId: 't-solved', status: 'closed' }, {}, { requireWritable: true })).rejects.toThrow(ForbiddenException);
    await expect(check({ ownerId: 'user-1' }, { id: 'user-2' })).rejects.toThrow(ForbiddenException);
    await expect(check({}, {})).rejects.toThrow(ForbiddenException); // old room with no owner or ticket
    await expect(check(null, {})).rejects.toThrow(NotFoundException);
    await expect(check({ ticketId: 't-open' }, {}, undefined, 'bad-id')).rejects.toThrow(NotFoundException);
  });

  it('throws NotFoundException for invalid roomId on getMessages and saveMessage', async () => {
    const service = new ChatService(
      createRoomModel() as never,
      createMessageModel() as never,
      createSupportClient() as never,
    );

    await expect(service.getMessages('not-an-object-id')).rejects.toThrow(
      NotFoundException,
    );
    await expect(
      service.saveMessage({
        roomId: 'not-an-object-id',
        content: 'hi',
        sender: 'Mona',
        senderRole: 'customer',
      }),
    ).rejects.toThrow(NotFoundException);
  });

  it('saves a message with ObjectId roomId and bumps room updatedAt', async () => {
    const roomModel = createRoomModel();
    const messageModel = createMessageModel();
    const service = new ChatService(
      roomModel as never,
      messageModel as never,
      createSupportClient() as never,
    );
    const roomId = new Types.ObjectId().toHexString();

    await service.saveMessage({
      roomId,
      content: 'Hello',
      sender: 'Mona',
      senderRole: 'customer',
    });

    expect(messageModel.create).toHaveBeenCalledWith({
      roomId: expect.any(Types.ObjectId),
      sender: 'Mona',
      senderRole: 'customer',
      content: 'Hello',
    });
    expect(roomModel.findByIdAndUpdate).toHaveBeenCalledWith(
      roomId,
      { $set: { updatedAt: expect.any(Date) } },
      { timestamps: false },
    );
  });
});
