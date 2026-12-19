import { NotFoundException } from '@nestjs/common';
import { Types } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { ChatService } from '../src/chat/chat.service.js';

function createRoomModel() {
  return {
    create: vi.fn(async (doc) => ({ _id: new Types.ObjectId(), ...doc })),
    find: vi.fn(() => ({
      sort: vi.fn(() => ({
        exec: vi.fn(async () => []),
      })),
    })),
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
      participants: ['Mona', 'Agent 1'],
    });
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