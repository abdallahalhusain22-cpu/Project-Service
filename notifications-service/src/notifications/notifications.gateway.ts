import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
} from '@nestjs/websockets';

import { ConfigService } from '@nestjs/config';
import { Server, Socket } from 'socket.io';
import { timingSafeEqual } from 'crypto';

@WebSocketGateway({
  namespace: '/notifications',
})
export class NotificationsGateway
  implements OnGatewayConnection
{
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly configService: ConfigService,
  ) {}

  async handleConnection(client: Socket) {
    const apiKey = client.handshake.auth?.apiKey;
    const userId = client.handshake.auth?.userId;

    const expectedKey =
      this.configService.get<string>('INTERNAL_API_KEY');

    if (
      typeof apiKey !== 'string' ||
      !expectedKey ||
      typeof userId !== 'string' ||
      !userId.trim()
    ) {
      client.disconnect(true);
      return;
    }

    const received = Buffer.from(apiKey);
    const expected = Buffer.from(expectedKey);

    if (
      received.length !== expected.length ||
      !timingSafeEqual(received, expected)
    ) {
      client.disconnect(true);
      return;
    }

    await client.join(`user:${userId}`);

    client.emit('connected', {
      userId,
      message: 'Notifications connected',
    });
  }

  sendNotification(
    userId: string,
    notification: unknown,
  ) {
    this.server
      .to(`user:${userId}`)
      .emit('newNotification', notification);
  }

  sendUnreadCount(userId: string, count: number) {
    this.server
      .to(`user:${userId}`)
      .emit('unreadCount', { count });
  }
}