import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { jest } from '@jest/globals';

import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

describe('NotificationsController', () => {
  let controller: NotificationsController;

  const mockNotification = {
    _id: '507f1f77bcf86cd799439011',
    userId: 'user-001',
    title: 'Payment Successful',
    message: 'Your payment has been completed.',
    type: 'payment',
    isRead: false,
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
            useValue: {
              get: jest.fn(() => 'test-api-key'),
            },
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

  it('should create a notification', async () => {
    const dto = {
      userId: 'user-001',
      title: 'Payment Successful',
      message: 'Your payment has been completed.',
      type: 'payment',
    };

    expect(await controller.create(dto)).toEqual(
      mockNotification,
    );

    expect(
      notificationsService.create,
    ).toHaveBeenCalledWith(dto);
  });

  it('should return user notifications', async () => {
    expect(
      await controller.findByUser('user-001'),
    ).toEqual([mockNotification]);

    expect(
      notificationsService.findByUser,
    ).toHaveBeenCalledWith('user-001');
  });

  it('should return unread notification count', async () => {
    expect(
      await controller.getUnreadCount('user-001'),
    ).toEqual({
      count: 1,
    });

    expect(
      notificationsService.getUnreadCount,
    ).toHaveBeenCalledWith('user-001');
  });

  it('should mark a notification as read', async () => {
    const result = await controller.markAsRead(
      'user-001',
      mockNotification._id,
    );

    expect(result.isRead).toBe(true);

    expect(
      notificationsService.markAsRead,
    ).toHaveBeenCalledWith(
      mockNotification._id,
      'user-001',
    );
  });

  it('should mark all notifications as read', async () => {
    expect(
      await controller.markAllAsRead('user-001'),
    ).toEqual({
      modifiedCount: 1,
    });

    expect(
      notificationsService.markAllAsRead,
    ).toHaveBeenCalledWith('user-001');
  });
});