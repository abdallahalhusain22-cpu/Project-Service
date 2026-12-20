import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { TicketsController } from '../src/tickets/tickets.controller.js';
import type { GatewayUser } from '../src/guards/gateway-user.guard.js';

const customer: GatewayUser = {
  id: 'user-1',
  email: 'customer@example.com',
  name: 'Customer One',
  role: 'customer',
};

const agent: GatewayUser = {
  id: 'agent-1',
  email: 'agent@example.com',
  name: 'Agent One',
  role: 'agent',
};

describe('TicketsController', () => {
  let controller: TicketsController;
  let ticketsService: {
    createTicket: ReturnType<typeof vi.fn>;
    listTickets: ReturnType<typeof vi.fn>;
    getTicketById: ReturnType<typeof vi.fn>;
    setStatus: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    ticketsService = {
      createTicket: vi.fn(),
      listTickets: vi.fn(),
      getTicketById: vi.fn(),
      setStatus: vi.fn(),
    };
    controller = new TicketsController(ticketsService as never);
  });

  it('creates a ticket and forwards authorization header', async () => {
    const dto = { title: 'Login issue', description: 'Cannot sign in' };
    const created = { id: 't-1', ...dto, status: 'open' };
    ticketsService.createTicket.mockResolvedValue(created);

    const result = await controller.create(dto, customer, 'Bearer tok-123');

    expect(ticketsService.createTicket).toHaveBeenCalledWith(
      dto,
      customer,
      'Bearer tok-123',
    );
    expect(result).toBe(created);
  });

  it('lists tickets without status filter when omitted', async () => {
    const rows = [{ id: 't-1' }];
    ticketsService.listTickets.mockResolvedValue(rows);

    const result = await controller.list(undefined, agent);

    expect(ticketsService.listTickets).toHaveBeenCalledWith(agent, undefined);
    expect(result).toBe(rows);
  });

  it('lists tickets with valid open or solved status filter', async () => {
    ticketsService.listTickets.mockResolvedValue([]);

    await controller.list('open', customer);
    expect(ticketsService.listTickets).toHaveBeenLastCalledWith(customer, 'open');

    await controller.list('solved', customer);
    expect(ticketsService.listTickets).toHaveBeenLastCalledWith(customer, 'solved');
  });

  it('throws BadRequestException on invalid status filter', () => {
    expect(() => controller.list('closed', customer)).toThrow(BadRequestException);
    expect(ticketsService.listTickets).not.toHaveBeenCalled();
  });

  it('fetches a single ticket by id for the current user', async () => {
    const ticket = { id: 't-1', ownerId: customer.id };
    ticketsService.getTicketById.mockResolvedValue(ticket);

    const result = await controller.getOne('t-1', customer);

    expect(ticketsService.getTicketById).toHaveBeenCalledWith('t-1', customer);
    expect(result).toBe(ticket);
  });

  it('updates ticket status and forwards authorization header', async () => {
    const updated = { id: 't-1', status: 'solved' };
    ticketsService.setStatus.mockResolvedValue(updated);

    const result = await controller.updateStatus(
      't-1',
      { status: 'solved' },
      agent,
      'Bearer tok-456',
    );

    expect(ticketsService.setStatus).toHaveBeenCalledWith(
      't-1',
      'solved',
      agent,
      'Bearer tok-456',
    );
    expect(result).toBe(updated);
  });
});
