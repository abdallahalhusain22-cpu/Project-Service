import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';

import { NotificationsService } from './notifications.service';
import { NotificationsGateway } from './notifications.gateway';
import { Notification } from './schemas/notification.schema';

describe('NotificationsService', () => {
  let service: NotificationsService;

  const mockNotification = {
    _id: '507f1f77bcf86cd799439011',
    userId: 'user-001',
    title: 'Payment Successful',
    message: 'Your payment has been completed.',
    type: 'payment',
    isRead: false,
  };

  const notificationModel = {
    create: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    countDocuments: jest.fn(),
    updateMany: jest.fn(),
  };

  const gateway = {
    sendNotification: jest.fn(),
    sendUnreadCount: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    notificationModel.countDocuments.mockReturnValue({
      exec: jest.fn(async () => 1),
    });

    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          NotificationsService,
          {
            provide: getModelToken(Notification.name),
            useValue: notificationModel,
          },
          {
            provide: NotificationsGateway,
            useValue: gateway,
          },
        ],
      }).compile();

    service = module.get<NotificationsService>(
      NotificationsService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create and broadcast a notification', async () => {
    notificationModel.create.mockReturnValue(
      Promise.resolve(mockNotification),
    );

    const result = await service.create({
      userId: 'user-001',
      title: 'Payment Successful',
      message: 'Your payment has been completed.',
      type: 'payment',
    });

    expect(result).toEqual(mockNotification);

    expect(gateway.sendNotification).toHaveBeenCalledWith(
      'user-001',
      mockNotification,
    );

    expect(gateway.sendUnreadCount).toHaveBeenCalledWith(
      'user-001',
      1,
    );
  });

  it('should not broadcast duplicate notifications', async () => {
    notificationModel.findOneAndUpdate.mockReturnValue({
      exec: jest.fn(async () => ({
        value: mockNotification,
        lastErrorObject: {
          updatedExisting: true,
        },
      })),
    });

    const result = await service.create({
      userId: 'user-001',
      title: 'Payment Successful',
      message: 'Your payment has been completed.',
      type: 'payment',
      eventId: 'payment-event-001',
    });

    expect(result).toEqual(mockNotification);

    expect(
      gateway.sendNotification,
    ).not.toHaveBeenCalled();
  });

  it('should return notifications by user ID', async () => {
    notificationModel.find.mockReturnValue({
      sort: jest.fn().mockReturnValue({
        exec: jest.fn(async () => [mockNotification]),
      }),
    });

    expect(
      await service.findByUser('user-001'),
    ).toEqual([mockNotification]);

    expect(notificationModel.find).toHaveBeenCalledWith({
      userId: 'user-001',
    });
  });

  it('should return unread notification count', async () => {
    expect(
      await service.getUnreadCount('user-001'),
    ).toEqual({ count: 1 });

    expect(
      notificationModel.countDocuments,
    ).toHaveBeenCalledWith({
      userId: 'user-001',
      isRead: false,
    });
  });

  it('should mark a notification as read', async () => {
    const readNotification = {
      ...mockNotification,
      isRead: true,
    };

    notificationModel.findOneAndUpdate.mockReturnValue({
      exec: jest.fn(async () => readNotification),
    });

    const result = await service.markAsRead(
      mockNotification._id,
      'user-001',
    );

    expect(result.isRead).toBe(true);

    expect(
      notificationModel.findOneAndUpdate,
    ).toHaveBeenCalledWith(
      {
        _id: mockNotification._id,
        userId: 'user-001',
      },
      {
        $set: { isRead: true },
      },
      {
        new: true,
      },
    );
  });

  it('should reject invalid notification ID', async () => {
    await expect(
      service.markAsRead('invalid-id', 'user-001'),
    ).rejects.toThrow(NotFoundException);
  });

  it('should reject missing notification', async () => {
    notificationModel.findOneAndUpdate.mockReturnValue({
      exec: jest.fn(async () => null),
    });

    await expect(
      service.markAsRead(
        mockNotification._id,
        'user-001',
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('should mark all notifications as read', async () => {
    notificationModel.updateMany.mockReturnValue({
      exec: jest.fn(async () => ({
        modifiedCount: 3,
      })),
    });

    notificationModel.countDocuments.mockReturnValue({
      exec: jest.fn(async () => 0),
    });

    expect(
      await service.markAllAsRead('user-001'),
    ).toEqual({
      modifiedCount: 3,
    });

    expect(
      gateway.sendUnreadCount,
    ).toHaveBeenCalledWith('user-001', 0);
  });
});