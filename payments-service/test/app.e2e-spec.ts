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
import { PaymentsController } from '../src/payments/payments.controller';
import { PaymentsService } from '../src/payments/payments.service';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Payments API (e2e)', () => {
  let app: INestApplication;

  const mockPayment = {
    orderId: 'order-001',
    userId: 'user-001',
    amount: 500,
    currency: 'EGP',
    method: 'card',
    status: 'pending',
  };

  const mockPaymentsService = {
    create: jest.fn(async () => mockPayment),
    findAll: jest.fn(async () => [mockPayment]),
    findOne: jest.fn(async () => mockPayment),
    findByUser: jest.fn(async () => [mockPayment]),
    handleWebhook: jest.fn(async () => ({
      ...mockPayment,
      status: 'completed',
    })),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        controllers: [
          AppController,
          PaymentsController,
        ],
        providers: [
          AppService,
          {
            provide: PaymentsService,
            useValue: mockPaymentsService,
          },
          {
            provide: ConfigService,
            useValue: {
              get: (key: string) => {
                if (key === 'INTERNAL_API_KEY') {
                  return 'test-api-key';
                }

                if (key === 'PAYMENT_WEBHOOK_SECRET') {
                  return 'test-webhook-secret';
                }

                return undefined;
              },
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

    app.useGlobalFilters(new HttpExceptionFilter());

    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health - should return 200', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect(({ body }) => {
        expect(body.status).toBe('ok');
        expect(body.service).toBe('payments-service');
      });
  });

  it('GET /payments - should reject missing API key', async () => {
    await request(app.getHttpServer())
      .get('/payments')
      .expect(401);
  });

  it('GET /payments - should reject wrong API key', async () => {
    await request(app.getHttpServer())
      .get('/payments')
      .set('x-api-key', 'wrong-key')
      .expect(401);
  });

  it('GET /payments - should return payments', async () => {
    await request(app.getHttpServer())
      .get('/payments')
      .set('x-api-key', 'test-api-key')
      .expect(200)
      .expect(({ body }) => {
        expect(body.success).toBe(true);
        expect(body.data).toEqual([mockPayment]);
      });
  });

  it('POST /payments - should create payment', async () => {
    await request(app.getHttpServer())
      .post('/payments')
      .set('x-api-key', 'test-api-key')
      .send({
        orderId: 'order-001',
        userId: 'user-001',
        amount: 500,
        method: 'card',
      })
      .expect(201)
      .expect(({ body }) => {
        expect(body.success).toBe(true);
        expect(body.data.status).toBe('pending');
      });
  });

  it('POST /payments - should reject invalid data', async () => {
    await request(app.getHttpServer())
      .post('/payments')
      .set('x-api-key', 'test-api-key')
      .send({
        orderId: 'order-001',
        userId: 'user-001',
        amount: -500,
        method: 'invalid',
      })
      .expect(400)
      .expect(({ body }) => {
        expect(body.success).toBe(false);
        expect(body.statusCode).toBe(400);
      });
  });

  it('POST /payments/webhook - should reject wrong secret', async () => {
    await request(app.getHttpServer())
      .post('/payments/webhook')
      .set('x-webhook-secret', 'wrong-secret')
      .send({
        transactionId: 'test-transaction',
        status: 'completed',
      })
      .expect(401);
  });

  it('POST /payments/webhook - should accept valid secret', async () => {
    await request(app.getHttpServer())
      .post('/payments/webhook')
      .set('x-webhook-secret', 'test-webhook-secret')
      .send({
        transactionId: 'test-transaction',
        status: 'completed',
      })
      .expect(200)
      .expect(({ body }) => {
        expect(body.success).toBe(true);
        expect(body.data.status).toBe('completed');
      });
  });
});