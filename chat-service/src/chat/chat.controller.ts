import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ChatService } from './chat.service.js';
import { CreateRoomDto } from './dto/chat.dto.js';
import {CurrentUser, GatewayUserGuard} from '../guards/gateway-user.guard.js';
import type { GatewayUser } from '../guards/gateway-user.guard.js';

@UseGuards(GatewayUserGuard)
@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get('rooms')
  getRooms(@CurrentUser() user: GatewayUser) {
    return this.chatService.listRooms(user);
  }

  @Post('rooms')
  createRoom(
    @Body() dto: CreateRoomDto,
    @CurrentUser() user: GatewayUser,
  ) {
    return this.chatService.createRoom(dto, user);
  }

  @Get('rooms/:roomId/messages')
  getRoomMessages(
    @Param('roomId') roomId: string,
    @CurrentUser() user: GatewayUser,
  ) {
    // TODO(support-service): verify ticket ownership for roomId when user.role === 'customer'.
    void user;
    return this.chatService.getMessages(roomId);
  }
}