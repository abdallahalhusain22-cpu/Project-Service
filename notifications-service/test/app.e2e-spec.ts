import { Test, TestingModule } from '@nestjs/testing';
import {
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config';
import { jest } from '@jest/globals';
import request from 'supertest';

import { AppController } from '../src/app.controller';
import { AppService } from '../src/app.service';

import { NotificationsController } from '../src/notifications/notifications.controller';
import { NotificationsService } from '../src/notifications/notifications.service';

describe('Notifications Service (e2e)', () => {
  let app: INestApplication;

  const apiKey = 'test-api-key';

  const notification = {
    _id: '507f1f77bcf86cd799439011',
    userId: 'user-001',
    title: 'Payment Successful',
    message: 'Your payment has been completed.',
    type: 'payment',
    isRead: false,
  };

  const notificationsService = {
    create: jest.fn(async () => notification),

    findByUser: jest.fn(async () => [
      notification,
    ]),

    getUnreadCount: jest.fn(async () => ({
      count: 1,
    })),

    markAsRead: jest.fn(async () => ({
      ...notification,
      isRead: true,
    })),

    markAllAsRead: jest.fn(async () => ({
      modifiedCount: 1,
    })),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        controllers: [
          AppController,
          NotificationsController,
        ],

        providers: [
          AppService,

          {
            provide: NotificationsService,
            useValue: notificationsService,
          },

          {
            provide: ConfigService,
            useValue: {
              get: jest.fn(() => apiKey),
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

  afterAll(async () => {
    await app.close();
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

  it('GET notifications - should reject missing API key', async () => {
    await request(app.getHttpServer())
      .get('/notifications/user/user-001')
      .expect(401);
  });

  it('GET notifications - should reject invalid API key', async () => {
    await request(app.getHttpServer())
      .get('/notifications/user/user-001')
      .set('x-api-key', 'wrong-key')
      .expect(401);
  });

  it('GET notifications - should accept valid API key', async () => {
    const response = await request(app.getHttpServer())
      .get('/notifications/user/user-001')
      .set('x-api-key', apiKey)
      .expect(200);

    expect(response.body).toEqual([
      notification,
    ]);
  });

  it('POST /notifications - should create notification', async () => {
    await request(app.getHttpServer())
      .post('/notifications')
      .set('x-api-key', apiKey)
      .send({
        userId: 'user-001',
        title: 'Payment Successful',
        message: 'Your payment has been completed.',
        type: 'payment',
      })
      .expect(201)
      .expect(notification);
  });

  it('POST /notifications - should reject invalid data', async () => {
    await request(app.getHttpServer())
      .post('/notifications')
      .set('x-api-key', apiKey)
      .send({
        userId: 'user-001',
        title: '',
        type: 'invalid-type',
      })
      .expect(400);
  });

  it('GET unread-count - should return unread count', async () => {
    await request(app.getHttpServer())
      .get('/notifications/user/user-001/unread-count')
      .set('x-api-key', apiKey)
      .expect(200)
      .expect({ count: 1 });
  });

  it('PATCH notification - should mark as read', async () => {
    const response = await request(app.getHttpServer())
      .patch(
        `/notifications/user/user-001/${notification._id}/read`,
      )
      .set('x-api-key', apiKey)
      .expect(200);

    expect(response.body.isRead).toBe(true);
  });

  it('PATCH read-all - should mark all as read', async () => {
    await request(app.getHttpServer())
      .patch('/notifications/user/user-001/read-all')
      .set('x-api-key', apiKey)
      .expect(200)
      .expect({ modifiedCount: 1 });
  });
});