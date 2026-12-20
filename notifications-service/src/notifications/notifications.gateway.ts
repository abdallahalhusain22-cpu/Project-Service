
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
} from '@nestjs/websockets';

import { Namespace, Socket } from 'socket.io';

import {
  isGatewayKey,
  userFromHeaders,
} from '../common/gateway-user.guard';

@WebSocketGateway({
  namespace: '/notifications',
})
export class NotificationsGateway
  implements OnGatewayConnection
{
  @WebSocketServer()
  server: Namespace;

  async handleConnection(client: Socket) {
    const headers = client.handshake.headers;

    if (!isGatewayKey(headers['x-api-key'])) {
      client.disconnect(true);
      return;
    }

    const user = userFromHeaders(headers);

    if (!user) {
      client.disconnect(true);
      return;
    }

    client.data.user = user;

    await client.join(`user:${user.id}`);

    client.emit('connected', {
      userId: user.id,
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

  sendUnreadCount(
    userId: string,
    count: number,
  ) {
    this.server
      .to(`user:${userId}`)
      .emit('unreadCount', { count });
  }
}
