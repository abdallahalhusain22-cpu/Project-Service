import { WsException } from '@nestjs/websockets';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatGateway } from '../src/chat/chat.gateway.js';
import * as guardModule from '../src/guards/gateway-user.guard.js';

describe('ChatGateway', () => {
  const chatService = {
    getMessages: vi.fn(async () => [{ content: 'prior' }]),
    saveMessage: vi.fn(async (input) => ({ _id: 'm1', ...input })),
  };

  let gateway: ChatGateway;

  beforeEach(() => {
    vi.restoreAllMocks();
    chatService.getMessages.mockClear();
    chatService.saveMessage.mockClear();
    gateway = new ChatGateway(chatService as never);
    gateway.server = { to: vi.fn(() => ({ emit: vi.fn() })) } as never;
  });

  it('disconnects unauthorized sockets on handleConnection', () => {
    vi.spyOn(guardModule, 'authenticateSocket').mockReturnValue(null);
    const client = {
      id: 'sock-1',
      data: {},
      emit: vi.fn(),
      disconnect: vi.fn(),
    };

    gateway.handleConnection(client as never);

    expect(client.disconnect).toHaveBeenCalledWith(true);
  });

  it('throws WsException on message:send when client has no authenticated user', async () => {
    const client = { data: {} };

    await expect(
      gateway.handleSendMessage(client as never, {
        roomId: 'room-1',
        content: 'hi',
      }),
    ).rejects.toThrow(WsException);
  });

  it('maps non-customer roles to agent senderRole and broadcasts message:new', async () => {
    const roomEmit = vi.fn();
    gateway.server = { to: vi.fn(() => ({ emit: roomEmit })) } as never;
    const client = {
      data: {
        user: { id: 'u-2', email: 'admin@msa.edu', name: 'Admin', role: 'admin' },
      },
    };

    await gateway.handleSendMessage(client as never, {
      roomId: 'room-1',
      content: 'Resolved',
    });

    expect(chatService.saveMessage).toHaveBeenCalledWith({
      roomId: 'room-1',
      content: 'Resolved',
      sender: 'Admin',
      senderRole: 'agent',
    });
    expect(gateway.server.to).toHaveBeenCalledWith('room-1');
    expect(roomEmit).toHaveBeenCalledWith(
      'message:new',
      expect.objectContaining({ senderRole: 'agent' }),
    );
  });
});