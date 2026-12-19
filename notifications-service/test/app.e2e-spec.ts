
import { Test, TestingModule } from '@nestjs/testing';

import {
  INestApplication,
  ValidationPipe,
  NotFoundException,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { jest } from '@jest/globals';
import request from 'supertest';

import { AppController } from '../src/app.controller';
import { AppService } from '../src/app.service';

import { NotificationsController } from '../src/notifications/notifications.controller';
import { NotificationsService } from '../src/notifications/notifications.service';

import { GatewayUserGuard } from '../src/common/gateway-user.guard';

describe('Notifications Service (e2e)', () => {
  let app: INestApplication;
  let originalApiKey: string | undefined;

  const apiKey = 'test-api-key';
  const serviceSecret = 'test-service-secret';

  const userHeaders = {
    'x-api-key': apiKey,
    'x-user-id': 'user-001',
    'x-user-email': 'test@example.com',
    'x-user-name': 'Test%20User',
    'x-user-role': 'customer',
  };

  const secondUserHeaders = {
    ...userHeaders,
    'x-user-id': 'user-002',
  };

  const notification = {
    _id: '507f1f77bcf86cd799439011',
    userId: 'user-001',
    title: 'Payment Successful',
    message: 'Your payment has been completed.',
    type: 'payment',
    isRead: false,
  };

  const notificationDto = {
    userId: 'user-001',
    title: 'Payment Successful',
    message: 'Your payment has been completed.',
    type: 'payment',
  };

  const notificationsService = {
    create: jest.fn(async () => notification),

    findByUser: jest.fn(async (userId: string) =>
      userId === notification.userId
        ? [notification]
        : [],
    ),

    getUnreadCount: jest.fn(async (userId: string) => ({
      count: userId === notification.userId ? 1 : 0,
    })),

    markAsRead: jest.fn(
      async (id: string, userId: string) => {
        if (
          id !== notification._id ||
          userId !== notification.userId
        ) {
          throw new NotFoundException(
            'Notification not found',
          );
        }

        return {
          ...notification,
          isRead: true,
        };
      },
    ),

    markAllAsRead: jest.fn(async (userId: string) => ({
      modifiedCount:
        userId === notification.userId ? 1 : 0,
    })),
  };

  beforeAll(async () => {
    originalApiKey = process.env.INTERNAL_API_KEY;

    process.env.INTERNAL_API_KEY = apiKey;

    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        controllers: [
          AppController,
          NotificationsController,
        ],

        providers: [
          AppService,
          GatewayUserGuard,

          {
            provide: NotificationsService,
            useValue: notificationsService,
          },

          {
            provide: ConfigService,
            useValue: {
              get: jest.fn((key: string) => {
                if (key === 'INTERNAL_API_KEY') {
                  return apiKey;
                }

                if (
                  key === 'NOTIFICATION_SERVICE_SECRET'
                ) {
                  return serviceSecret;
                }

                return undefined;
              }),
            },
          },
        ],
      }).compile();

    app = moduleFixture.createNestApplication();

    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(async () => {
    try {
      if (app) {
        await app.close();
      }
    } finally {
      if (originalApiKey === undefined) {
        delete process.env.INTERNAL_API_KEY;
      } else {
        process.env.INTERNAL_API_KEY = originalApiKey;
      }
    }
  });

  it('GET /health - should return healthy status', async () => {
    const response = await request(app.getHttpServer())
      .get('/health')
      .expect(200);

    expect(response.body.status).toBe('ok');

    expect(response.body.service).toBe(
      'notifications-service',
    );
  });

  it('GET /notifications/me - should reject missing API key', async () => {
    await request(app.getHttpServer())
      .get('/notifications/me')
      .set('x-user-id', 'user-001')
      .expect(401);

    expect(
      notificationsService.findByUser,
    ).not.toHaveBeenCalled();
  });

  it('GET /notifications/me - should reject invalid API key', async () => {
    await request(app.getHttpServer())
      .get('/notifications/me')
      .set({
        ...userHeaders,
        'x-api-key': 'wrong-key',
      })
      .expect(401);

    expect(
      notificationsService.findByUser,
    ).not.toHaveBeenCalled();
  });

  it('GET /notifications/me - should reject unauthenticated users', async () => {
    await request(app.getHttpServer())
      .get('/notifications/me')
      .set('x-api-key', apiKey)
      .expect(401);

    expect(
      notificationsService.findByUser,
    ).not.toHaveBeenCalled();
  });

  it('GET /notifications/me - should return authenticated user notifications', async () => {
    const response = await request(app.getHttpServer())
      .get('/notifications/me')
      .set(userHeaders)
      .expect(200);

    expect(response.body).toEqual([
      notification,
    ]);

    expect(
      notificationsService.findByUser,
    ).toHaveBeenCalledWith('user-001');
  });

  it('GET /notifications/me - should isolate notifications between users', async () => {
    await request(app.getHttpServer())
      .get('/notifications/me')
      .set(secondUserHeaders)
      .expect(200)
      .expect([]);

    expect(
      notificationsService.findByUser,
    ).toHaveBeenCalledWith('user-002');
  });

  it('POST /notifications - should create notification with valid credentials', async () => {
    await request(app.getHttpServer())
      .post('/notifications')
      .set('x-api-key', apiKey)
      .set('x-service-secret', serviceSecret)
      .send(notificationDto)
      .expect(201)
      .expect(notification);

    expect(
      notificationsService.create,
    ).toHaveBeenCalledWith(notificationDto);
  });

  it('POST /notifications - should reject missing API key', async () => {
    await request(app.getHttpServer())
      .post('/notifications')
      .set('x-service-secret', serviceSecret)
      .send(notificationDto)
      .expect(401);

    expect(
      notificationsService.create,
    ).not.toHaveBeenCalled();
  });

  it('POST /notifications - should reject invalid API key', async () => {
    await request(app.getHttpServer())
      .post('/notifications')
      .set('x-api-key', 'wrong-key')
      .set('x-service-secret', serviceSecret)
      .send(notificationDto)
      .expect(401);

    expect(
      notificationsService.create,
    ).not.toHaveBeenCalled();
  });

  it('POST /notifications - should reject missing service secret', async () => {
    await request(app.getHttpServer())
      .post('/notifications')
      .set(userHeaders)
      .send(notificationDto)
      .expect(401);

    expect(
      notificationsService.create,
    ).not.toHaveBeenCalled();
  });

  it('POST /notifications - should reject invalid service secret', async () => {
    await request(app.getHttpServer())
      .post('/notifications')
      .set('x-api-key', apiKey)
      .set('x-service-secret', 'wrong-secret')
      .send(notificationDto)
      .expect(401);

    expect(
      notificationsService.create,
    ).not.toHaveBeenCalled();
  });

  it('POST /notifications - should reject invalid data', async () => {
    await request(app.getHttpServer())
      .post('/notifications')
      .set('x-api-key', apiKey)
      .set('x-service-secret', serviceSecret)
      .send({
        userId: 'user-001',
        title: '',
        type: 'invalid-type',
      })
      .expect(400);

    expect(
      notificationsService.create,
    ).not.toHaveBeenCalled();
  });

  it('POST /notifications - should reject unexpected properties', async () => {
    await request(app.getHttpServer())
      .post('/notifications')
      .set('x-api-key', apiKey)
      .set('x-service-secret', serviceSecret)
      .send({
        ...notificationDto,
        isRead: true,
      })
      .expect(400);

    expect(
      notificationsService.create,
    ).not.toHaveBeenCalled();
  });

  it('GET unread-count - should return authenticated user unread count', async () => {
    await request(app.getHttpServer())
      .get('/notifications/me/unread-count')
      .set(userHeaders)
      .expect(200)
      .expect({ count: 1 });

    expect(
      notificationsService.getUnreadCount,
    ).toHaveBeenCalledWith('user-001');
  });

  it('GET unread-count - should reject unauthenticated users', async () => {
    await request(app.getHttpServer())
      .get('/notifications/me/unread-count')
      .set('x-api-key', apiKey)
      .expect(401);

    expect(
      notificationsService.getUnreadCount,
    ).not.toHaveBeenCalled();
  });

  it('PATCH notification - should mark own notification as read', async () => {
    const response = await request(app.getHttpServer())
      .patch(
        `/notifications/me/${notification._id}/read`,
      )
      .set(userHeaders)
      .expect(200);

    expect(response.body.isRead).toBe(true);

    expect(
      notificationsService.markAsRead,
    ).toHaveBeenCalledWith(
      notification._id,
      'user-001',
    );
  });

  it('PATCH notification - should reject access to another user notification', async () => {
    await request(app.getHttpServer())
      .patch(
        `/notifications/me/${notification._id}/read`,
      )
      .set(secondUserHeaders)
      .expect(404);

    expect(
      notificationsService.markAsRead,
    ).toHaveBeenCalledWith(
      notification._id,
      'user-002',
    );
  });

  it('PATCH notification - should reject unauthenticated users', async () => {
    await request(app.getHttpServer())
      .patch(
        `/notifications/me/${notification._id}/read`,
      )
      .set('x-api-key', apiKey)
      .expect(401);

    expect(
      notificationsService.markAsRead,
    ).not.toHaveBeenCalled();
  });

  it('PATCH read-all - should mark authenticated user notifications as read', async () => {
    await request(app.getHttpServer())
      .patch('/notifications/me/read-all')
      .set(userHeaders)
      .expect(200)
      .expect({ modifiedCount: 1 });

    expect(
      notificationsService.markAllAsRead,
    ).toHaveBeenCalledWith('user-001');
  });

  it('PATCH read-all - should reject unauthenticated users', async () => {
    await request(app.getHttpServer())
      .patch('/notifications/me/read-all')
      .set('x-api-key', apiKey)
      .expect(401);

    expect(
      notificationsService.markAllAsRead,
    ).not.toHaveBeenCalled();
  });

  it('PATCH read-all - should only target the authenticated user', async () => {
    await request(app.getHttpServer())
      .patch('/notifications/me/read-all')
      .set(secondUserHeaders)
      .expect(200)
      .expect({ modifiedCount: 0 });

    expect(
      notificationsService.markAllAsRead,
    ).toHaveBeenCalledWith('user-002');
  });

  it('GET legacy user endpoint - should no longer be available', async () => {
    await request(app.getHttpServer())
      .get('/notifications/user/user-001')
      .set(userHeaders)
      .expect(404);
  });
});
