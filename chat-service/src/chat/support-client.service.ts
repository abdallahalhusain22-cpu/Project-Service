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
  private get supportServiceUrl(): string {
    return (
      process.env.SUPPORT_SERVICE_URL ?? 'http://localhost:4010'
    ).replace(/\/+$/, '');
  }

  private buildHeaders(actor: GatewayUser): Record<string, string> {
    return {
      'x-api-key': process.env.INTERNAL_API_KEY ?? '',
      'x-user-id': actor.id,
      'x-user-email': actor.email,
      'x-user-name': encodeURIComponent(actor.name ?? ''),
      'x-user-role': actor.role,
    };
  }

  async getTicket(
    ticketId: string,
    actor: GatewayUser,
    _authorization?: string,
  ): Promise<SupportTicket> {
    let res: Response;
    try {
      res = await fetch(
        `${this.supportServiceUrl}/support/tickets/${encodeURIComponent(ticketId)}`,
        { headers: this.buildHeaders(actor) },
      );
    } catch {
      throw new ServiceUnavailableException('Unable to reach support service');
    }

    if (res.status === 404) {
      throw new NotFoundException('Ticket not found');
    }
    if (res.status === 403) {
      throw new ForbiddenException('You do not have access to this ticket');
    }
    if (!res.ok) {
      let message = `Support service returned ${res.status}`;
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