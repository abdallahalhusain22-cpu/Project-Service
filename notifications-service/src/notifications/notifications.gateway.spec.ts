
import { Test, TestingModule } from '@nestjs/testing';
import { jest } from '@jest/globals';

import { NotificationsGateway } from './notifications.gateway';

describe('NotificationsGateway', () => {
  let gateway: NotificationsGateway;
  let originalApiKey: string | undefined;

  const createClient = (
    headers: Record<string, string>,
  ) => ({
    handshake: {
      headers,
    },
    data: {},
    disconnect: jest.fn(),
    join: jest.fn(async () => undefined),
    emit: jest.fn(),
  });

  beforeEach(async () => {
    originalApiKey = process.env.INTERNAL_API_KEY;

    process.env.INTERNAL_API_KEY = 'test-api-key';

    const module: TestingModule =
      await Test.createTestingModule({
        providers: [NotificationsGateway],
      }).compile();

    gateway = module.get<NotificationsGateway>(
      NotificationsGateway,
    );
  });

  afterEach(() => {
    if (originalApiKey === undefined) {
      delete process.env.INTERNAL_API_KEY;
    } else {
      process.env.INTERNAL_API_KEY = originalApiKey;
    }

    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(gateway).toBeDefined();
  });

  it('should reject invalid API key', async () => {
    const client = createClient({
      'x-api-key': 'wrong-key',
      'x-user-id': 'user-001',
    });

    await gateway.handleConnection(client as any);

    expect(client.disconnect).toHaveBeenCalledWith(true);
    expect(client.join).not.toHaveBeenCalled();
    expect(client.emit).not.toHaveBeenCalled();
  });

  it('should reject missing API key', async () => {
    const client = createClient({
      'x-user-id': 'user-001',
    });

    await gateway.handleConnection(client as any);

    expect(client.disconnect).toHaveBeenCalledWith(true);
    expect(client.join).not.toHaveBeenCalled();
  });

  it('should reject unauthenticated users', async () => {
    const client = createClient({
      'x-api-key': 'test-api-key',
    });

    await gateway.handleConnection(client as any);

    expect(client.disconnect).toHaveBeenCalledWith(true);
    expect(client.join).not.toHaveBeenCalled();
  });

  it('should accept authenticated gateway connections', async () => {
    const client = createClient({
      'x-api-key': 'test-api-key',
      'x-user-id': 'user-001',
      'x-user-email': 'test@example.com',
      'x-user-name': 'Test%20User',
      'x-user-role': 'customer',
    });

    await gateway.handleConnection(client as any);

    expect(client.join).toHaveBeenCalledWith(
      'user:user-001',
    );

    expect(client.data).toEqual({
      user: {
        id: 'user-001',
        email: 'test@example.com',
        name: 'Test User',
        role: 'customer',
      },
    });

    expect(client.emit).toHaveBeenCalledWith(
      'connected',
      {
        userId: 'user-001',
        message: 'Notifications connected',
      },
    );

    expect(client.disconnect).not.toHaveBeenCalled();
  });

  it('should assign different users to separate rooms', async () => {
    const firstClient = createClient({
      'x-api-key': 'test-api-key',
      'x-user-id': 'user-001',
    });

    const secondClient = createClient({
      'x-api-key': 'test-api-key',
      'x-user-id': 'user-002',
    });

    await gateway.handleConnection(firstClient as any);
    await gateway.handleConnection(secondClient as any);

    expect(firstClient.join).toHaveBeenCalledWith(
      'user:user-001',
    );

    expect(secondClient.join).toHaveBeenCalledWith(
      'user:user-002',
    );

    expect(firstClient.join).not.toHaveBeenCalledWith(
      'user:user-002',
    );

    expect(secondClient.join).not.toHaveBeenCalledWith(
      'user:user-001',
    );
  });

  it('should send notifications only to the target user room', () => {
    const emit = jest.fn();

    const to = jest.fn(() => ({
      emit,
    }));

    gateway.server = {
      to,
    } as any;

    const notification = {
      title: 'Payment Successful',
      message: 'Your payment has been completed.',
      type: 'payment',
    };

    gateway.sendNotification(
      'user-001',
      notification,
    );

    expect(to).toHaveBeenCalledTimes(1);

    expect(to).toHaveBeenCalledWith(
      'user:user-001',
    );

    expect(emit).toHaveBeenCalledWith(
      'newNotification',
      notification,
    );
  });

  it('should send unread count to the target user room', () => {
    const emit = jest.fn();

    const to = jest.fn(() => ({
      emit,
    }));

    gateway.server = {
      to,
    } as any;

    gateway.sendUnreadCount('user-001', 3);

    expect(to).toHaveBeenCalledTimes(1);

    expect(to).toHaveBeenCalledWith(
      'user:user-001',
    );

    expect(emit).toHaveBeenCalledWith(
      'unreadCount',
      {
        count: 3,
      },
    );
  });

  it('should reject connections when server API key is missing', async () => {
    delete process.env.INTERNAL_API_KEY;

    const client = createClient({
      'x-api-key': 'test-api-key',
      'x-user-id': 'user-001',
    });

    await gateway.handleConnection(client as any);

    expect(client.disconnect).toHaveBeenCalledWith(true);
    expect(client.join).not.toHaveBeenCalled();
  });
});
