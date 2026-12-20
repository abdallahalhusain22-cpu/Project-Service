import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { GatewayUser } from '../guards/gateway-user.guard.js';

export type SupportTicket = {
  id: string;
  title: string;
  ownerId: string;
  status: 'open' | 'solved';
};

@Injectable()
export class SupportClientService {
  private readonly gatewayUrl = (
    process.env.API_GATEWAY_URL ?? 'http://localhost:4000/api'
  ).replace(/\/+$/, '');

  private buildHeaders(
    actor: GatewayUser,
    authorization?: string,
  ): Record<string, string> {
    const headers: Record<string, string> = {};
    if (authorization) {
      headers.authorization = authorization;
    } else {
      headers['x-api-key'] = process.env.INTERNAL_API_KEY ?? '';
      headers['x-user-id'] = actor.id;
      headers['x-user-email'] = actor.email;
      headers['x-user-name'] = encodeURIComponent(actor.name ?? '');
      headers['x-user-role'] = actor.role;
    }
    return headers;
  }

  async getTicket(
    ticketId: string,
    actor: GatewayUser,
    authorization?: string,
  ): Promise<SupportTicket> {
    let res: Response;
    try {
      res = await fetch(
        `${this.gatewayUrl}/support/tickets/${encodeURIComponent(ticketId)}`,
        { headers: this.buildHeaders(actor, authorization) },
      );
    } catch {
      throw new ServiceUnavailableException('Unable to reach API gateway');
    }

    if (res.status === 404) {
      throw new NotFoundException('Ticket not found');
    }
    if (res.status === 403) {
      throw new ForbiddenException('You do not have access to this ticket');
    }
    if (!res.ok) {
      let message = `API gateway returned ${res.status}`;
      try {
        const body = (await res.json()) as { message?: string };
        if (body?.message) message = `${message}: ${body.message}`;
      } catch {
        // ignore non-JSON error bodies
      }
      throw new ServiceUnavailableException(message);
    }

    return (await res.json()) as SupportTicket;
  }

  async assertCanAccessTicket(
    ticketId: string,
    actor: GatewayUser,
    authorization?: string,
  ): Promise<SupportTicket> {
    const ticket = await this.getTicket(ticketId, actor, authorization);
    if (
      actor.role !== 'agent' &&
      actor.role !== 'admin' &&
      ticket.ownerId !== actor.id
    ) {
      throw new ForbiddenException('You do not have access to this ticket');
    }
    return ticket;
  }
}