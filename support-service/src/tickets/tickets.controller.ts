import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentUser,
  GatewayUserGuard,
} from '../guards/gateway-user.guard.js';
import type { GatewayUser } from '../guards/gateway-user.guard.js';
import type { TicketStatus } from '../schemas/ticket.schema.js';
import { CreateTicketDto, UpdateTicketStatusDto } from './dto/ticket.dto.js';
import { TicketsService } from './tickets.service.js';

@UseGuards(GatewayUserGuard)
@Controller('support/tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Post()
  create(@Body() dto: CreateTicketDto, @CurrentUser() user: GatewayUser, @Headers("authorization") authorization?: string) {
    return this.ticketsService.createTicket(dto, user, authorization);
  }

  @Get()
  list(
    @Query('status') status: string | undefined,
    @CurrentUser() user: GatewayUser,
  ) {
    let parsedStatus: TicketStatus | undefined;
    if (status !== undefined) {
      if (status !== 'open' && status !== 'solved') {
        throw new BadRequestException('Invalid ticket status filter');
      }
      parsedStatus = status;
    }
    return this.ticketsService.listTickets(user, parsedStatus);
  }

  @Get(':id')
  getOne(@Param('id') id: string, @CurrentUser() user: GatewayUser) {
    return this.ticketsService.getTicketById(id, user);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateTicketStatusDto,
    @CurrentUser() user: GatewayUser,
    @Headers("authorization") authorization?: string
  ) {
    return this.ticketsService.setStatus(id, dto.status, user, authorization);
  }
}