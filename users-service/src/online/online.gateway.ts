import { Logger } from '@nestjs/common';
import {
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import { isGatewayKey, userFromHeaders, type GatewayUser } from '../common/gateway-auth.js';
import { UsersService } from '../users/users.service.js';
import { OnlineService } from './online.service.js';

// Real-time feature: WHO IS ONLINE NOW.
//
// Browser:  connectSocket('users', '/online')   (lib/socket.ts, sends the JWT as ?token=)
//   -> gateway checks the token -> this namespace, with x-api-key and x-user-* headers.
// Logged-in users are counted. Guests can watch the list but are not counted.
// Every change is pushed to everyone as the event "online": { count, users: [{ id, name, since }] }.
@WebSocketGateway({ namespace: '/online' })
export class OnlineGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Namespace;

  private readonly logger = new Logger('Online');

  constructor(
    private readonly online: OnlineService,
    private readonly users: UsersService,
  ) {}

  async handleConnection(client: Socket) {
    // Only the API Gateway may connect (the key is added by the gateway, never by the browser).
    if (!isGatewayKey(client.handshake.headers['x-api-key'])) {
      client.disconnect(true);
      return;
    }
    const user = userFromHeaders(client.handshake.headers);
    client.data.user = user;

    if (user && this.online.add(user.id, user.name, client.id)) {
      this.logger.log(`${user.name} is online`);
      this.broadcast();
      this.saveLastSeen(user);
    }
    // The new client gets the current list right away.
    client.emit('online', this.online.snapshot());
  }

  handleDisconnect(client: Socket) {
    const user = client.data.user as GatewayUser | null | undefined;
    if (!user) return;
    if (this.online.remove(user.id, client.id)) {
      this.logger.log(`${user.name} went offline`);
      this.broadcast();
      void this.users.markSeen(user.id).catch(() => undefined);
    }
  }

  private broadcast() {
    this.server.emit('online', this.online.snapshot());
  }

  // Creates the profile if needed and records when the user was last seen. Never blocks the socket.
  private saveLastSeen(user: GatewayUser) {
    void this.users.sync(user, { lastSeenAt: new Date() }).catch((err: unknown) => {
      this.logger.warn(`could not save last seen for ${user.id}: ${String(err)}`);
    });
  }
}
