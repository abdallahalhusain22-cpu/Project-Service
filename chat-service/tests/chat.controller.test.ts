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
    };
    const controller = new ChatController(chatService as never);

    await controller.getRooms(user);
    await controller.createRoom({ name: 'Queue' }, user);
    await controller.getRoomMessages('r1', user);

    expect(chatService.listRooms).toHaveBeenCalledWith(user);
    expect(chatService.createRoom).toHaveBeenCalledWith({ name: 'Queue' }, user);
    expect(chatService.getMessages).toHaveBeenCalledWith('r1');
  });
});