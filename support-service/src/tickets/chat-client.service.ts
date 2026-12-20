import { Injectable, Logger } from '@nestjs/common';
import type { GatewayUser } from '../guards/gateway-user.guard.js';
import type { TicketStatus } from '../schemas/ticket.schema.js';

@Injectable()
export class ChatClientService {
  private readonly logger = new Logger(ChatClientService.name);
  private readonly gatewayUrl = (
    process.env.API_GATEWAY_URL ?? 'http://localhost:4000/api'
  ).replace(/\/+$/, '');

  async syncTicketStatus(
    ticketId: string,
    ticketStatus: TicketStatus,
    actor: GatewayUser,
    authorization?: string
  ): Promise<void> {
    const roomStatus = ticketStatus === 'solved' ? 'closed' : 'open';
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
  
    if (authorization) {
      headers.authorization = authorization;
    } else {
      headers['x-api-key'] = process.env.INTERNAL_API_KEY ?? '';
      headers['x-user-id'] = actor.id;
      headers['x-user-email'] = actor.email;
      headers['x-user-name'] = encodeURIComponent(actor.name ?? '');
      headers['x-user-role'] = actor.role;
    }

    try {
      const res = await fetch(
        `${this.gatewayUrl}/chat/rooms/by-ticket/${encodeURIComponent(ticketId)}/status`,
        {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ status: roomStatus }),
        },
      );

      if (!res.ok) {
        this.logger.warn(
          `Failed to sync chat room status for ticket ${ticketId}: gateway returned ${res.status}`,
        );
      }
    } catch (err) {
      this.logger.warn(
        `Failed to reach API gateway for chat status sync on ticket ${ticketId}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }

  async provisionRoomForTicket(
    ticketId: string,
    actor: GatewayUser,
    authorization?: string,
    ticketStatus: TicketStatus = 'open',
  ): Promise<void> {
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

    try {
      const res = await fetch(
        `${this.gatewayUrl}/chat/rooms/by-ticket/${encodeURIComponent(ticketId)}`,
        {
          method: 'POST',
          headers,
        },
      );

      if (!res.ok) {
        this.logger.warn(
          `Failed to provision chat room for ticket ${ticketId} (${ticketStatus}): gateway returned ${res.status}`,
        );
        return;
      }

      if (ticketStatus === 'solved') {
        await this.syncTicketStatus(ticketId, ticketStatus, actor, authorization);
      }
    } catch (err) {
      this.logger.warn(
        `Failed to reach API gateway to provision chat room for ticket ${ticketId}: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }
  }
}