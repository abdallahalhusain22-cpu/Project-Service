import { Body, Controller, Get, Headers, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ChatService } from './chat.service.js';
import { CreateRoomDto, UpdateRoomStatusDto } from './dto/chat.dto.js';
import {CurrentUser, GatewayUserGuard} from '../guards/gateway-user.guard.js';
import type { GatewayUser } from '../guards/gateway-user.guard.js';

@UseGuards(GatewayUserGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('rooms')
  getRooms(
    @CurrentUser() user: GatewayUser,
    @Headers('authorization') authorization?: string,
  ) {
    return this.chatService.listRooms(user, authorization);
  }

  @Post('rooms')
  createRoom(
    @Body() dto: CreateRoomDto,
    @CurrentUser() user: GatewayUser,
    @Headers('authorization') authorization?: string,
  ) {
    return this.chatService.createRoom(dto, user, authorization);
  }

  @Get('rooms/by-ticket/:ticketId')
  getRoomByTicket(
    @Param('ticketId') ticketId: string,
    @CurrentUser() user: GatewayUser,
    @Headers('authorization') authorization?: string,
  ) {
    return this.chatService.getOrCreateRoomByTicket(
      ticketId,
      user,
      undefined,
      authorization,
    );
  }

  @Post('rooms/by-ticket/:ticketId')
  createOrGetRoomByTicket(
    @Param('ticketId') ticketId: string,
    @CurrentUser() user: GatewayUser,
    @Headers('authorization') authorization?: string,
  ) {
    return this.chatService.getOrCreateRoomByTicket(
      ticketId,
      user,
      undefined,
      authorization,
    );
  }

  @Patch('rooms/by-ticket/:ticketId/status')
  syncRoomStatus(
    @Param('ticketId') ticketId: string,
    @Body() dto: UpdateRoomStatusDto,
    @CurrentUser() user: GatewayUser,
    @Headers('authorization') authorization?: string,
  ) {
    return this.chatService.syncRoomStatusByTicket(
      ticketId,
      dto.status,
      user,
      authorization,
    );
  }

  @Get('rooms/:roomId/messages')
  async getRoomMessages(
    @Param('roomId') roomId: string,
    @CurrentUser() user: GatewayUser,
    @Headers('authorization') authorization?: string,
  ) {
    await this.chatService.assertRoomAccess(roomId, user, undefined, authorization);
    return this.chatService.getMessages(roomId, user, authorization);
  }
}