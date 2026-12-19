import { ForbiddenException } from '@nestjs/common';
import { WsException } from '@nestjs/websockets';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChatGateway } from '../src/chat/chat.gateway.js';
import * as guardModule from '../src/guards/gateway-user.guard.js';

describe('ChatGateway', () => {
  const chatService = {
    getMessages: vi.fn(async () => [{ content: 'prior' }]),
    saveMessage: vi.fn(async (input) => ({ _id: 'm1', ...input })),
    assertRoomAccess: vi.fn(async (): Promise<unknown> => ({})),
  };

  let gateway: ChatGateway;

  beforeEach(() => {
    vi.restoreAllMocks();
    chatService.getMessages.mockClear();
    chatService.saveMessage.mockClear();
    chatService.assertRoomAccess.mockReset();
    chatService.assertRoomAccess.mockResolvedValue({});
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

  it('stops join, send, typing and leave when room access is refused', async () => {
    chatService.assertRoomAccess.mockRejectedValue(new ForbiddenException());
    const toEmit = vi.fn();
    const client = {
      data: {
        user: { id: 'u-9', email: 'omar@msa.edu', name: 'Omar', role: 'customer' },
      },
      join: vi.fn(),
      leave: vi.fn(),
      emit: vi.fn(),
      to: vi.fn(() => ({ emit: toEmit })),
    };
    const c = client as never;
    const roomId = 'room-1';

    await expect(gateway.handleJoinRoom(c, { roomId })).rejects.toThrow(ForbiddenException);
    await expect(gateway.handleSendMessage(c, { roomId, content: 'hi' })).rejects.toThrow(ForbiddenException);
    await expect(gateway.handleTyping(c, { roomId, isTyping: true })).rejects.toThrow(ForbiddenException);
    await expect(gateway.handleLeaveRoom(c, { roomId })).rejects.toThrow(ForbiddenException);

    expect(client.join).not.toHaveBeenCalled();
    expect(client.emit).not.toHaveBeenCalled();
    expect(toEmit).not.toHaveBeenCalled();
    expect(chatService.getMessages).not.toHaveBeenCalled();
    expect(chatService.saveMessage).not.toHaveBeenCalled();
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