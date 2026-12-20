import { ForbiddenException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ChatController } from '../src/chat/chat.controller.js';

describe('ChatController', () => {
  const user = {
    id: 'user-1',
    email: 'agent@msa.edu',
    name: 'Agent',
    role: 'agent' as const,
  };

  it('delegates getRooms, createRoom, and getRoomMessages to ChatService', async () => {
    const chatService = {
      listRooms: vi.fn(async () => []),
      createRoom: vi.fn(async (dto) => ({ _id: 'r1', ...dto })),
      getMessages: vi.fn(async () => []),
      assertRoomAccess: vi.fn(async () => ({})),
    };
    const controller = new ChatController(chatService as never);

    await controller.getRooms(user);
    await controller.createRoom({ name: 'Queue', ticketId: 't-1' }, user);
    await controller.getRoomMessages('r1', user);

    expect(chatService.listRooms).toHaveBeenCalledWith(user, undefined);
    expect(chatService.createRoom).toHaveBeenCalledWith(
      { name: 'Queue', ticketId: 't-1' },
      user,
      undefined,
    );
    expect(chatService.assertRoomAccess).toHaveBeenCalledWith(
      'r1',
      user,
      undefined,
      undefined,
    );
    expect(chatService.getMessages).toHaveBeenCalledWith('r1', user, undefined);
  });

  it('does not return messages when room access is refused', async () => {
    const chatService = {
      getMessages: vi.fn(async () => []),
      assertRoomAccess: vi.fn(async () => {
        throw new ForbiddenException();
      }),
    };
    const controller = new ChatController(chatService as never);

    await expect(controller.getRoomMessages('r1', user)).rejects.toThrow(
      ForbiddenException,
    );
    expect(chatService.getMessages).not.toHaveBeenCalled();
  });
});
