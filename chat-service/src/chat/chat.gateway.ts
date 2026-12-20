import { UseFilters, UseGuards } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { ChatService } from './chat.service.js';
import {
  JoinRoomPayload,
  SendMessagePayload,
  TypingPayload,
} from './dto/chat.dto.js';
import {
  authenticateSocket,
  GatewayUser,
  GatewayUserGuard,
} from '../guards/gateway-user.guard.js';
import { ChatExceptionFilter } from './chat-exception.filter.js';

function getSocketUser(client: Socket): GatewayUser {
  const user = client.data?.user as GatewayUser | undefined;
  if (!user) {
    throw new WsException('Authentication required');
  }
  return user;
}

function isHttpExceptionLike(
  err: unknown,
): err is { getStatus: () => number } {
  return (
    typeof err === 'object' &&
    err !== null &&
    'getStatus' in err &&
    typeof (err as { getStatus?: unknown }).getStatus === 'function'
  );
}

function extractBearerToken(client: Socket): string | undefined {
  const authHeader = client.handshake.headers?.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    return authHeader;
  }
  const authToken = client.handshake.auth?.token;
  if (typeof authToken === 'string' && authToken) {
    return `Bearer ${authToken}`;
  }
  const queryToken = client.handshake.query?.token;
  if (typeof queryToken === 'string' && queryToken) {
    return `Bearer ${queryToken}`;
  }
  return undefined;
}

@UseFilters(ChatExceptionFilter)
@UseGuards(GatewayUserGuard)
@WebSocketGateway({ cors: { origin: '*' } })
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(private readonly chatService: ChatService) {}

  handleConnection(client: Socket) {
    const user = authenticateSocket(client);
    if (!user) {
      client.emit('error', new WsException('Unauthorized chat connection'));
      client.disconnect(true);
      return;
    }

    client.data.user = user;
    client.data.authorization = extractBearerToken(client);
    console.log(
      `Chat socket connected: ${client.id} (${user.id}, ${user.role})`,
    );
  }

  handleDisconnect(client: Socket) {
    const user = client.data?.user as GatewayUser | undefined;
    console.log(
      `Chat socket disconnected: ${client.id} (${user?.id ?? 'unknown'})`,
    );
  }

  @SubscribeMessage('room:join')
  async handleJoinRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: JoinRoomPayload,
  ) {
    const user = getSocketUser(client);

    // Enforces ticket ownership/access for customers (and agents/admins) before joining
    await this.chatService.assertRoomAccess(payload.roomId, user);

    await client.join(payload.roomId);
    const history = await this.chatService.getMessages(payload.roomId, user);
    client.emit('room:history', history);
    client.to(payload.roomId).emit('room:user_joined', {
      roomId: payload.roomId,
      user: user.name || user.email || user.id,
    });
    return { joined: true, roomId: payload.roomId };
  }

  @SubscribeMessage('room:leave')
  async handleLeaveRoom(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: JoinRoomPayload,
  ) {
    const user = getSocketUser(client);
    await this.chatService.assertRoomAccess(payload.roomId, user);

    await client.leave(payload.roomId);
    client.to(payload.roomId).emit('room:user_left', {
      roomId: payload.roomId,
      user: user.name || user.email || user.id,
    });
    return { left: true, roomId: payload.roomId };
  }

  @SubscribeMessage('message:send')
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: SendMessagePayload,
  ) {
    const user = getSocketUser(client);
    // TODO(support-service): enforce ticket ownership for user.role === 'customer'

    const sender = user.name || user.email || user.id;
    const senderRole = user.role === 'customer' ? 'customer' : 'agent';

    try {
      // Blocks unauthorized users and read-only/closed (solved) tickets
      await this.chatService.assertRoomAccess(payload.roomId, user, {
        requireWritable: true,
      });

      const saved = await this.chatService.saveMessage({
        roomId: payload.roomId,
        content: payload.content,
        sender,
        senderRole,
      });

      this.server.to(payload.roomId).emit('message:new', saved);
      return saved;
    } catch (err) {
      if (err instanceof WsException || isHttpExceptionLike(err)) {
        throw err;
      }
      console.error('message:send failed:', err);
      throw new WsException('Failed to save message');
    }
  }

  @SubscribeMessage('typing:update')
  async handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: TypingPayload,
  ) {
    const user = getSocketUser(client);
    await this.chatService.assertRoomAccess(payload.roomId, user);

    client.to(payload.roomId).emit('typing:update', {
      roomId: payload.roomId,
      user: user.name || user.email || user.id,
      isTyping: payload.isTyping,
    });
  }
}