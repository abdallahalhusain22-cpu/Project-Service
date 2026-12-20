import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupportClientService } from '../src/chat/support-client.service.js';
import type { GatewayUser } from '../src/guards/gateway-user.guard.js';

describe('SupportClientService', () => {
  const actor: GatewayUser = {
    id: 'u-1',
    email: 'mona@msa.edu',
    name: 'Mona Ali',
    role: 'customer',
  };

  let fetchMock: ReturnType<typeof vi.fn>;
  let service: SupportClientService;

  beforeEach(() => {
    process.env.SUPPORT_SERVICE_URL = 'http://localhost:4010/';
    process.env.INTERNAL_API_KEY = 'internal-secret';
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    service = new SupportClientService();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('calls support-service directly with internal x-api-key and x-user-* headers', async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: 't-1',
        title: 'Help',
        ownerId: 'u-1',
        status: 'open',
      }),
    });

    const ticket = await service.assertCanAccessTicket('t-1', actor, 'Bearer ignored');

    expect(ticket.id).toBe('t-1');
    expect(fetchMock).toHaveBeenCalledWith(
      'http://localhost:4010/support/tickets/t-1',
      {
        headers: {
          'x-api-key': 'internal-secret',
          'x-user-id': 'u-1',
          'x-user-email': 'mona@msa.edu',
          'x-user-name': 'Mona%20Ali',
          'x-user-role': 'customer',
        },
      },
    );
  });

  it('rejects another customer and maps 404 to NotFoundException', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({
        id: 't-2',
        title: 'Other',
        ownerId: 'u-2',
        status: 'open',
      }),
    });
    await expect(service.assertCanAccessTicket('t-2', actor)).rejects.toThrow(
      ForbiddenException,
    );

    fetchMock.mockResolvedValueOnce({ ok: false, status: 404 });
    await expect(service.assertCanAccessTicket('t-missing', actor)).rejects.toThrow(
      NotFoundException,
    );
  });
});
