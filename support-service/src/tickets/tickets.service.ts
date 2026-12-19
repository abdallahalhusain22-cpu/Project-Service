import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import type { GatewayUser } from '../guards/gateway-user.guard.js';
import {
  Ticket,
  TicketDocument,
  TicketStatus,
} from '../schemas/ticket.schema.js';
import { CreateTicketDto } from './dto/ticket.dto.js';

@Injectable()
export class TicketsService {
  constructor(
    @InjectModel(Ticket.name) private readonly ticketModel: Model<TicketDocument>,
  ) {}

  private isStaff(actor: GatewayUser): boolean {
    return actor.role === 'agent' || actor.role === 'admin';
  }

  private assertValidId(id: string): void {
    if (!Types.ObjectId.isValid(id)) {
      throw new NotFoundException('Ticket not found');
    }
  }

  async createTicket(dto: CreateTicketDto, actor: GatewayUser) {
    return this.ticketModel.create({
      title: dto.title.trim(),
      description: dto.description?.trim() || undefined,
      ownerId: actor.id,
      status: 'open',
    });
  }

  async listTickets(actor: GatewayUser, status?: TicketStatus) {
    const filter: Record<string, unknown> = this.isStaff(actor) ? {} : { ownerId: actor.id };
    filter.status = status ?? filter.status;

    return this.ticketModel.find(filter).sort({ createdAt: -1 }).exec();
  }

  async getTicketById(id: string, actor: GatewayUser) {
    this.assertValidId(id);
    const ticket = await this.ticketModel.findById(id).exec();
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }
    if (!this.isStaff(actor) && ticket.ownerId !== actor.id) {
      throw new ForbiddenException('You do not have access to this ticket');
    }
    return ticket;
  }

  async setStatus(id: string, status: TicketStatus, actor: GatewayUser) {
    this.assertValidId(id);
    const ticket = await this.ticketModel.findById(id).exec();
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    if (ticket.status === 'solved' && status === 'open') {
      throw new BadRequestException('Solved tickets cannot be reopened');
    }

    const isOwner = ticket.ownerId === actor.id;
    const isAgent = actor.role === 'agent';

    // Owners and agents can mark a ticket solved; any authenticated role check
    // for reopening follows the same rule unless you want admins restricted.
    if (!isOwner && !isAgent) {
      throw new ForbiddenException(
        'Only the ticket owner or a support agent can change ticket status',
      );
    }

    ticket.status = status;
    ticket.statusUpdatedBy = actor.id;
    ticket.statusUpdatedByRole = actor.role;
    ticket.resolvedAt = status === 'solved' ? new Date() : undefined;

    await ticket.save();

    // TODO(chat-service): publish ticket status change event so chat-service
    // can provision/open a room for 'open' or lock/close it for 'solved'.

    return ticket;
  }
}