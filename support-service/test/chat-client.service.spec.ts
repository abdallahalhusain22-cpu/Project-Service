import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ChatClientService } from '../src/tickets/chat-client.service.js';
import type { GatewayUser } from '../src/guards/gateway-user.guard.js';

const actor: GatewayUser = {
  id: 'u-42',
  email: 'u42@example.com',
  name: 'User 42',
  role: 'customer',
};

describe('ChatClientService', () => {
  let service: ChatClientService;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    process.env.API_GATEWAY_URL = 'http://localhost:4000/api/';
    process.env.INTERNAL_API_KEY = 'secret-key';
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    service = new ChatClientService();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('syncTicketStatus forwards bearer token and maps solved -> closed', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200 });

    await service.syncTicketStatus('t-99', 'solved', actor, 'Bearer abc');

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4000/api/chat/rooms/by-ticket/t-99/status',
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          authorization: 'Bearer abc',
        },
        body: JSON.stringify({ status: 'closed' }),
      },
    );
  });

  it('syncTicketStatus falls back to internal x-api-key and x-user-* headers', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200 });

    await service.syncTicketStatus('t-99', 'open', actor);

    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4000/api/chat/rooms/by-ticket/t-99/status',
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': 'secret-key',
          'x-user-id': 'u-42',
          'x-user-email': 'u42@example.com',
          'x-user-name': 'User%2042',
          'x-user-role': 'customer',
        },
        body: JSON.stringify({ status: 'open' }),
      },
    );
  });

  it('provisionRoomForTicket posts to gateway and syncs status when solved', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 201 });

    await service.provisionRoomForTicket('t-77', actor, 'Bearer xyz', 'solved');

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'http://localhost:4000/api/chat/rooms/by-ticket/t-77',
      {
        method: 'POST',
        headers: { authorization: 'Bearer xyz' },
      },
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'http://localhost:4000/api/chat/rooms/by-ticket/t-77/status',
      expect.objectContaining({ method: 'PATCH' }),
    );
  });

  it('swallows non-ok responses and network errors without throwing', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 502 });
    await expect(
      service.provisionRoomForTicket('t-1', actor, undefined, 'solved'),
    ).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fetchMock.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    await expect(
      service.syncTicketStatus('t-1', 'solved', actor),
    ).resolves.toBeUndefined();
  });
});
