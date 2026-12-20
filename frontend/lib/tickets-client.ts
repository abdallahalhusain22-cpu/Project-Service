import { api } from './api';
import { getToken, type User } from './auth';

export type TicketStatus = 'open' | 'solved';

export type Ticket = {
  id: string;
  title: string;
  description?: string;
  ownerId: string;
  status: TicketStatus;
  roomId?: string;
  createdAt?: string;
  updatedAt?: string;
  resolvedAt?: string;
};

export async function fetchTickets(
  status?: TicketStatus,
  token: string | undefined = getToken(),
  extraInit?: RequestInit,
): Promise<Ticket[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  const data = await api<Ticket[] | { tickets?: Ticket[] }>(
    `/support/tickets${query}`,
    {
      ...extraInit,
      token,
      cache: extraInit?.cache ?? 'no-store',
    },
  );
  return Array.isArray(data) ? data : data.tickets ?? [];
}

export async function createTicket(
  input: { title: string; description?: string },
  token: string | undefined = getToken(),
): Promise<Ticket> {
  return api<Ticket>('/support/tickets', {
    method: 'POST',
    token,
    body: JSON.stringify(input),
  });
}

export async function markTicketSolved(
  ticketId: string,
  token: string | undefined = getToken(),
): Promise<Ticket> {
  return api<Ticket>(
    `/support/tickets/${encodeURIComponent(ticketId)}/status`,
    {
      method: 'PATCH',
      token,
      body: JSON.stringify({ status: 'solved' }),
    },
  );
}

export function scopeTicketsForUser(
  tickets: Ticket[],
  user: User | null,
): Ticket[] {
  if (!user) return [];
  if (user.role === 'admin' || user.role === 'agent') return tickets;
  return tickets.filter((t) => t.ownerId === user.id);
}