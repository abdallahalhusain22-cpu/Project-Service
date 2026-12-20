import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { TicketsService } from '../src/tickets/tickets.service.js';
import type { GatewayUser } from '../src/guards/gateway-user.guard.js';

const VALID_ID = new Types.ObjectId().toString();
const OTHER_ID = new Types.ObjectId().toString();

const owner: GatewayUser = {
  id: 'cust-1',
  email: 'cust1@example.com',
  name: 'Cust 1',
  role: 'customer',
};

const outsider: GatewayUser = {
  id: 'cust-2',
  email: 'cust2@example.com',
  name: 'Cust 2',
  role: 'customer',
};

const agent: GatewayUser = {
  id: 'agent-1',
  email: 'agent@example.com',
  name: 'Agent',
  role: 'agent',
};

function makeExecChain<T>(value: T) {
  return {
    sort: vi.fn().mockReturnValue({ exec: vi.fn().mockResolvedValue(value) }),
    exec: vi.fn().mockResolvedValue(value),
  };
}

describe('TicketsService', () => {
  let service: TicketsService;
  let ticketModel: {
    create: ReturnType<typeof vi.fn>;
    find: ReturnType<typeof vi.fn>;
    findById: ReturnType<typeof vi.fn>;
  };
  let chatClient: {
    provisionRoomForTicket: ReturnType<typeof vi.fn>;
    syncTicketStatus: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    ticketModel = {
      create: vi.fn(),
      find: vi.fn(),
      findById: vi.fn(),
    };
    chatClient = {
      provisionRoomForTicket: vi.fn().mockResolvedValue(undefined),
      syncTicketStatus: vi.fn().mockResolvedValue(undefined),
    };
    service = new TicketsService(ticketModel as never, chatClient as never);
  });

  it('creates a trimmed open ticket and provisions a chat room', async () => {
    const created = {
      id: VALID_ID,
      _id: VALID_ID,
      title: 'Broken link',
      ownerId: owner.id,
      status: 'open',
    };
    ticketModel.create.mockResolvedValue(created);

    const res = await service.createTicket(
      { title: '  Broken link  ', description: '  details  ' },
      owner,
      'Bearer token',
    );

    expect(ticketModel.create).toHaveBeenCalledWith({
      title: 'Broken link',
      description: 'details',
      ownerId: owner.id,
      status: 'open',
    });
    expect(chatClient.provisionRoomForTicket).toHaveBeenCalledWith(
      VALID_ID,
      owner,
      'Bearer token',
    );
    expect(res).toBe(created);
  });

  it('still returns created ticket if chat room provisioning fails', async () => {
    const created = { id: VALID_ID, title: 'Outage', ownerId: owner.id, status: 'open' };
    ticketModel.create.mockResolvedValue(created);
    chatClient.provisionRoomForTicket.mockRejectedValue(new Error('gateway down'));

    const res = await service.createTicket({ title: 'Outage' }, owner);
    expect(res).toBe(created);
  });

  it('scopes listTickets to ownerId for customers and all tickets for staff', async () => {
    ticketModel.find.mockReturnValue(makeExecChain([]));

    await service.listTickets(owner, 'open');
    expect(ticketModel.find).toHaveBeenLastCalledWith({
      ownerId: owner.id,
      status: 'open',
    });

    await service.listTickets(agent);
    expect(ticketModel.find).toHaveBeenLastCalledWith({});
  });

  it('rejects invalid ObjectIds in getTicketById', async () => {
    await expect(service.getTicketById('not-an-id', owner)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('enforces ownership on getTicketById for customers and allows staff', async () => {
    const doc = { _id: VALID_ID, ownerId: owner.id, status: 'open' };
    ticketModel.findById.mockReturnValue(makeExecChain(doc));

    await expect(service.getTicketById(VALID_ID, outsider)).rejects.toThrow(
      ForbiddenException,
    );
    await expect(service.getTicketById(VALID_ID, owner)).resolves.toBe(doc);
    await expect(service.getTicketById(VALID_ID, agent)).resolves.toBe(doc);
  });

  it('prevents reopening a solved ticket', async () => {
    const solvedDoc = {
      _id: OTHER_ID,
      ownerId: owner.id,
      status: 'solved',
      save: vi.fn(),
    };
    ticketModel.findById.mockReturnValue(makeExecChain(solvedDoc));

    await expect(
      service.setStatus(OTHER_ID, 'open', agent),
    ).rejects.toThrow(BadRequestException);
    expect(solvedDoc.save).not.toHaveBeenCalled();
  });

  it('blocks non-owners who are not staff from changing status', async () => {
    const openDoc = {
      _id: VALID_ID,
      ownerId: owner.id,
      status: 'open',
      save: vi.fn(),
    };
    ticketModel.findById.mockReturnValue(makeExecChain(openDoc));

    await expect(
      service.setStatus(VALID_ID, 'solved', outsider),
    ).rejects.toThrow(ForbiddenException);
  });

  it('marks ticket solved, saves audit fields, and syncs chat room status', async () => {
    const openDoc = {
      id: VALID_ID,
      _id: VALID_ID,
      ownerId: owner.id,
      status: 'open',
      save: vi.fn().mockResolvedValue(undefined),
    };
    ticketModel.findById.mockReturnValue(makeExecChain(openDoc));

    const res = await service.setStatus(VALID_ID, 'solved', agent, 'Bearer tok');

    expect(openDoc.status).toBe('solved');
    expect(openDoc.statusUpdatedBy).toBe(agent.id);
    expect(openDoc.statusUpdatedByRole).toBe('agent');
    expect(openDoc.resolvedAt).toBeInstanceOf(Date);
    expect(openDoc.save).toHaveBeenCalled();
    expect(chatClient.syncTicketStatus).toHaveBeenCalledWith(
      VALID_ID,
      'solved',
      agent,
      'Bearer tok',
    );
    expect(res).toBe(openDoc);
  });
});
