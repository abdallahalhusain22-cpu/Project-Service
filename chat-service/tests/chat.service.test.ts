import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { ChatService } from '../src/chat/chat.service.js';

function createRoomModel(room: { ownerId?: string } | null = null) {
  return {
    create: vi.fn(async (doc) => ({ _id: new Types.ObjectId(), ...doc })),
    find: vi.fn(() => ({
      sort: vi.fn(() => ({
        exec: vi.fn(async () => []),
      })),
    })),
    findById: vi.fn(() => ({ exec: vi.fn(async () => room) })),
    findByIdAndUpdate: vi.fn(async () => null),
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

describe('ChatService', () => {
  const actor = {
    id: 'user-1',
    email: 'student@msa.edu',
    name: 'Mona',
    role: 'customer' as const,
  };

  it('creates a room and deduplicates the actor in participants', async () => {
    const roomModel = createRoomModel();
    const messageModel = createMessageModel();
    const service = new ChatService(roomModel as never, messageModel as never);

    await service.createRoom(
      { name: 'Help', participants: ['Mona', 'Agent 1'] },
      actor,
    );

    expect(roomModel.create).toHaveBeenCalledWith({
      name: 'Help',
      ownerId: 'user-1',
      participants: ['Mona', 'Agent 1'],
    });
  });

  it('lists only own rooms for a customer and all rooms for staff', async () => {
    const roomModel = createRoomModel();
    const service = new ChatService(roomModel as never, createMessageModel() as never);

    await service.listRooms(actor);
    expect(roomModel.find).toHaveBeenLastCalledWith({ ownerId: 'user-1' });

    await service.listRooms({ ...actor, role: 'agent' });
    expect(roomModel.find).toHaveBeenLastCalledWith({});

    await service.listRooms({ ...actor, role: 'admin' });
    expect(roomModel.find).toHaveBeenLastCalledWith({});
  });

  it('lets the owner and staff into a room and refuses other customers', async () => {
    const roomId = new Types.ObjectId().toHexString();
    const check = (room: { ownerId?: string } | null, user: object, id = roomId) =>
      new ChatService(
        createRoomModel(room) as never,
        createMessageModel() as never,
      ).assertRoomAccess(id, { ...actor, ...user });

    await expect(check({ ownerId: 'user-1' }, {})).resolves.toBeTruthy();
    await expect(check({ ownerId: 'user-1' }, { id: 'a1', role: 'agent' })).resolves.toBeTruthy();
    await expect(check({ ownerId: 'user-1' }, { id: 'a2', role: 'admin' })).resolves.toBeTruthy();
    await expect(check({ ownerId: 'user-1' }, { id: 'user-2' })).rejects.toThrow(ForbiddenException);
    await expect(check({}, {})).rejects.toThrow(ForbiddenException); // old room with no owner
    await expect(check(null, {})).rejects.toThrow(NotFoundException);
    await expect(check({ ownerId: 'user-1' }, {}, 'bad-id')).rejects.toThrow(NotFoundException);
  });

  it('throws NotFoundException for invalid roomId on getMessages and saveMessage', async () => {
    const service = new ChatService(
      createRoomModel() as never,
      createMessageModel() as never,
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
    const service = new ChatService(roomModel as never, messageModel as never);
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
    expect(roomModel.findByIdAndUpdate).toHaveBeenCalledWith(roomId, {
      updatedAt: expect.any(Date),
    });
  });
});