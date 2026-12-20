
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { jest } from '@jest/globals';

import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import type { GatewayUser } from '../common/gateway-user.guard';

describe('NotificationsController', () => {
  let controller: NotificationsController;

  const serviceSecret = 'test-service-secret';

  const mockUser: GatewayUser = {
    id: 'user-001',
    email: 'test@example.com',
    name: 'Test User',
    role: 'customer',
  };

  const mockNotification = {
    _id: '507f1f77bcf86cd799439011',
    userId: 'user-001',
    title: 'Payment Successful',
    message: 'Your payment has been completed.',
    type: 'payment',
    isRead: false,
  };

  const dto = {
    userId: 'user-001',
    title: 'Payment Successful',
    message: 'Your payment has been completed.',
    type: 'payment' as const,
  };

  const notificationsService = {
    create: jest.fn(async () => mockNotification),

    findByUser: jest.fn(async () => [
      mockNotification,
    ]),

    getUnreadCount: jest.fn(async () => ({
      count: 1,
    })),

    markAsRead: jest.fn(async () => ({
      ...mockNotification,
      isRead: true,
    })),

    markAllAsRead: jest.fn(async () => ({
      modifiedCount: 1,
    })),
  };

  const configService = {
    get: jest.fn((key: string) => {
      if (key === 'NOTIFICATION_SERVICE_SECRET') {
        return serviceSecret;
      }

      if (key === 'INTERNAL_API_KEY') {
        return 'test-api-key';
      }

      return undefined;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule =
      await Test.createTestingModule({
        controllers: [NotificationsController],

        providers: [
          {
            provide: NotificationsService,
            useValue: notificationsService,
          },
          {
            provide: ConfigService,
            useValue: configService,
          },
        ],
      }).compile();

    controller = module.get<NotificationsController>(
      NotificationsController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should create a notification with valid service secret', async () => {
    const result = await controller.create(
      serviceSecret,
      dto,
    );

    expect(result).toEqual(mockNotification);

    expect(
      notificationsService.create,
    ).toHaveBeenCalledWith(dto);
  });

  it('should reject an invalid service secret', async () => {
    await expect(
      Promise.resolve().then(() =>
        controller.create('wrong-secret', dto),
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(
      notificationsService.create,
    ).not.toHaveBeenCalled();
  });

  it('should reject a missing service secret', async () => {
    await expect(
      Promise.resolve().then(() =>
        controller.create('', dto),
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(
      notificationsService.create,
    ).not.toHaveBeenCalled();
  });

  it('should reject a missing server secret configuration', async () => {
    configService.get.mockReturnValueOnce(undefined);

    await expect(
      Promise.resolve().then(() =>
        controller.create(serviceSecret, dto),
      ),
    ).rejects.toThrow(UnauthorizedException);

    expect(
      notificationsService.create,
    ).not.toHaveBeenCalled();
  });

  it('should return authenticated user notifications', async () => {
    const result =
      await controller.findMyNotifications(mockUser);

    expect(result).toEqual([mockNotification]);

    expect(
      notificationsService.findByUser,
    ).toHaveBeenCalledWith(mockUser.id);
  });

  it('should return authenticated user unread count', async () => {
    const result =
      await controller.getUnreadCount(mockUser);

    expect(result).toEqual({
      count: 1,
    });

    expect(
      notificationsService.getUnreadCount,
    ).toHaveBeenCalledWith(mockUser.id);
  });

  it('should mark an authenticated user notification as read', async () => {
    const result = await controller.markAsRead(
      mockUser,
      mockNotification._id,
    );

    expect(result.isRead).toBe(true);

    expect(
      notificationsService.markAsRead,
    ).toHaveBeenCalledWith(
      mockNotification._id,
      mockUser.id,
    );
  });

  it('should mark all authenticated user notifications as read', async () => {
    const result =
      await controller.markAllAsRead(mockUser);

    expect(result).toEqual({
      modifiedCount: 1,
    });

    expect(
      notificationsService.markAllAsRead,
    ).toHaveBeenCalledWith(mockUser.id);
  });
});
