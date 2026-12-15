import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { jest } from '@jest/globals';

import { NotificationsGateway } from './notifications.gateway';

describe('NotificationsGateway', () => {
  let gateway: NotificationsGateway;

  beforeEach(async () => {
    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          NotificationsGateway,
          {
            provide: ConfigService,
            useValue: {
              get: jest.fn(() => 'test-api-key'),
            },
          },
        ],
      }).compile();

    gateway = module.get<NotificationsGateway>(
      NotificationsGateway,
    );
  });

  it('should be defined', () => {
    expect(gateway).toBeDefined();
  });

  it('should reject invalid API key', async () => {
    const client = {
      handshake: {
        auth: {
          apiKey: 'wrong-key',
          userId: 'user-001',
        },
      },
      disconnect: jest.fn(),
      join: jest.fn(),
      emit: jest.fn(),
    };

    await gateway.handleConnection(client as any);

    expect(client.disconnect).toHaveBeenCalledWith(true);
    expect(client.join).not.toHaveBeenCalled();
  });

  it('should accept valid API key', async () => {
    const client = {
      handshake: {
        auth: {
          apiKey: 'test-api-key',
          userId: 'user-001',
        },
      },
      disconnect: jest.fn(),
      join: jest.fn(async () => undefined),
      emit: jest.fn(),
    };

    await gateway.handleConnection(client as any);

    expect(client.join).toHaveBeenCalledWith(
      'user:user-001',
    );

    expect(client.emit).toHaveBeenCalledWith(
      'connected',
      {
        userId: 'user-001',
        message: 'Notifications connected',
      },
    );

    expect(client.disconnect).not.toHaveBeenCalled();
  });
});