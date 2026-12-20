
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

import { PaymentsController } from '../src/payments/payments.controller';
import { PaymentsService } from '../src/payments/payments.service';

import { GatewayUserGuard } from '../src/common/gateway-user.guard';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';

describe('Payments API (e2e)', () => {
  let app: INestApplication;

  const apiKey = 'test-api-key';
  const webhookSecret = 'test-webhook-secret';

  const originalApiKey = process.env.INTERNAL_API_KEY;

  const mockPayment = {
    _id: '6b1f9edfd553bbc90a222ce2',
    orderId: 'order-001',
    userId: 'user-001',
    amount: 500,
    currency: 'EGP',
    method: 'card',
    status: 'pending',
    transactionId: 'test-transaction',
  };

  const customerHeaders = {
    'x-api-key': apiKey,
    'x-user-id': 'user-001',
    'x-user-email': 'customer@example.com',
    'x-user-name': 'Test%20Customer',
    'x-user-role': 'customer',
  };

  const secondUserHeaders = {
    ...customerHeaders,
    'x-user-id': 'user-002',
    'x-user-email': 'second@example.com',
  };

  const adminHeaders = {
    ...customerHeaders,
    'x-user-id': 'admin-001',
    'x-user-role': 'admin',
  };

  const webhookDto = {
    transactionId: 'test-transaction',
    status: 'completed',
  };

  const mockPaymentsService = {
    createForOrder: jest.fn(async () => mockPayment),

    findAll: jest.fn(async () => [mockPayment]),

    findOne: jest.fn(async (id: string) => {
      if (id !== mockPayment._id) {
        throw new NotFoundException(
          'Payment not found',
        );
      }

      return mockPayment;
    }),

    findByUser: jest.fn(async (userId: string) => {
      return userId === mockPayment.userId
        ? [mockPayment]
        : [];
    }),

    handleWebhook: jest.fn(async () => ({
      ...mockPayment,
      status: 'completed',
    })),
  };

  beforeAll(async () => {
    process.env.INTERNAL_API_KEY = apiKey;

    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        controllers: [
          AppController,
          PaymentsController,
        ],

        providers: [
          AppService,
          GatewayUserGuard,

          {
            provide: PaymentsService,
            useValue: mockPaymentsService,
          },

          {
            provide: ConfigService,
            useValue: {
              get: (key: string) => {
                if (key === 'INTERNAL_API_KEY') {
                  return apiKey;
                }

                if (key === 'PAYMENT_WEBHOOK_SECRET') {
                  return webhookSecret;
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

    app.useGlobalFilters(
      new HttpExceptionFilter(),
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
        process.env.INTERNAL_API_KEY =
          originalApiKey;
      }
    }
  });

  // 1. Health Check

  it('GET /health - should return 200', async () => {
    await request(app.getHttpServer())
      .get('/health')
      .expect(200)
      .expect(({ body }) => {
        expect(body.status).toBe('ok');
        expect(body.service).toBe(
          'payments-service',
        );
      });
  });

  // 2. Authentication

  it('GET /payments - should reject missing API key', async () => {
    await request(app.getHttpServer())
      .get('/payments')
      .expect(401);
  });

  it('GET /payments - should reject wrong API key', async () => {
    await request(app.getHttpServer())
      .get('/payments')
      .set({
        ...adminHeaders,
        'x-api-key': 'wrong-key',
      })
      .expect(401);
  });

  it('GET /payments - should reject unauthenticated requests', async () => {
    await request(app.getHttpServer())
      .get('/payments')
      .set('x-api-key', apiKey)
      .expect(401);
  });

  // 3. Admin Authorization

  it('GET /payments - should reject customers', async () => {
    await request(app.getHttpServer())
      .get('/payments')
      .set(customerHeaders)
      .expect(403);

    expect(
      mockPaymentsService.findAll,
    ).not.toHaveBeenCalled();
  });

  it('GET /payments - should allow admins', async () => {
    await request(app.getHttpServer())
      .get('/payments')
      .set(adminHeaders)
      .expect(200)
      .expect(({ body }) => {
        expect(body.success).toBe(true);
        expect(body.data).toEqual([
          mockPayment,
        ]);
      });
  });

  // 4. Payment History

  it('GET /payments/me - should return current user payments', async () => {
    await request(app.getHttpServer())
      .get('/payments/me')
      .set(customerHeaders)
      .expect(200)
      .expect(({ body }) => {
        expect(body.success).toBe(true);
        expect(body.data).toEqual([
          mockPayment,
        ]);
      });

    expect(
      mockPaymentsService.findByUser,
    ).toHaveBeenCalledWith('user-001');
  });

  it('GET /payments/me - should isolate another user payments', async () => {
    await request(app.getHttpServer())
      .get('/payments/me')
      .set(secondUserHeaders)
      .expect(200)
      .expect(({ body }) => {
        expect(body.success).toBe(true);
        expect(body.data).toEqual([]);
      });

    expect(
      mockPaymentsService.findByUser,
    ).toHaveBeenCalledWith('user-002');
  });

  it('GET /payments/me - should reject unauthenticated requests', async () => {
    await request(app.getHttpServer())
      .get('/payments/me')
      .set('x-api-key', apiKey)
      .expect(401);
  });

  // 5. Payment Ownership

  it('GET /payments/:id - should allow the payment owner', async () => {
    await request(app.getHttpServer())
      .get(`/payments/${mockPayment._id}`)
      .set(customerHeaders)
      .expect(200)
      .expect(({ body }) => {
        expect(body.success).toBe(true);
        expect(body.data).toEqual(
          mockPayment,
        );
      });
  });

  it('GET /payments/:id - should reject another customer', async () => {
    await request(app.getHttpServer())
      .get(`/payments/${mockPayment._id}`)
      .set(secondUserHeaders)
      .expect(404);
  });

  it('GET /payments/:id - should allow admins', async () => {
    await request(app.getHttpServer())
      .get(`/payments/${mockPayment._id}`)
      .set(adminHeaders)
      .expect(200)
      .expect(({ body }) => {
        expect(body.data).toEqual(
          mockPayment,
        );
      });
  });

  it('GET /payments/:id - should return 404 for missing payment', async () => {
    await request(app.getHttpServer())
      .get('/payments/nonexistent-payment')
      .set(customerHeaders)
      .expect(404);
  });

  it('GET /payments/:id - should reject unauthenticated requests', async () => {
    await request(app.getHttpServer())
      .get(`/payments/${mockPayment._id}`)
      .set('x-api-key', apiKey)
      .expect(401);
  });

  // 6. Payment Creation Protection

  it('POST /payments - should reject unauthenticated requests', async () => {
    await request(app.getHttpServer())
      .post('/payments')
      .set('x-api-key', apiKey)
      .send({
        orderId: 'order-001',
        method: 'card',
      })
      .expect(401);

    expect(
      mockPaymentsService.createForOrder,
    ).not.toHaveBeenCalled();
  });

  it('POST /payments - should reject client-supplied amount or userId', async () => {
    await request(app.getHttpServer())
      .post('/payments')
      .set(customerHeaders)
      .send({
        orderId: 'order-001',
        userId: 'user-001',
        amount: 1,
        method: 'card',
      })
      .expect(400);

    expect(
      mockPaymentsService.createForOrder,
    ).not.toHaveBeenCalled();
  });

  it('POST /payments - should create payment for verified order', async () => {
    await request(app.getHttpServer())
      .post('/payments')
      .set(customerHeaders)
      .send({
        orderId: 'order-001',
        method: 'card',
      })
      .expect(201)
      .expect(({ body }) => {
        expect(body.success).toBe(true);
        expect(body.data).toEqual(mockPayment);
      });

    expect(
      mockPaymentsService.createForOrder,
    ).toHaveBeenCalledWith(
      { orderId: 'order-001', method: 'card' },
      expect.objectContaining({ id: 'user-001', role: 'customer' }),
    );
  });

  // 7. Webhook Security

  it('POST /payments/webhook - should reject missing secret', async () => {
    await request(app.getHttpServer())
      .post('/payments/webhook')
      .send(webhookDto)
      .expect(401);

    expect(
      mockPaymentsService.handleWebhook,
    ).not.toHaveBeenCalled();
  });

  it('POST /payments/webhook - should reject wrong secret', async () => {
    await request(app.getHttpServer())
      .post('/payments/webhook')
      .set('x-webhook-secret', 'wrong-secret')
      .send(webhookDto)
      .expect(401);

    expect(
      mockPaymentsService.handleWebhook,
    ).not.toHaveBeenCalled();
  });

  it('POST /payments/webhook - should accept valid secret', async () => {
    await request(app.getHttpServer())
      .post('/payments/webhook')
      .set('x-webhook-secret', webhookSecret)
      .send(webhookDto)
      .expect(200)
      .expect(({ body }) => {
        expect(body.success).toBe(true);
        expect(body.data.status).toBe(
          'completed',
        );
      });

    expect(
      mockPaymentsService.handleWebhook,
    ).toHaveBeenCalledWith(webhookDto);
  });

  // 8. DTO Validation

  it('POST /payments/webhook - should reject invalid status', async () => {
    await request(app.getHttpServer())
      .post('/payments/webhook')
      .set('x-webhook-secret', webhookSecret)
      .send({
        transactionId: 'test-transaction',
        status: 'invalid-status',
      })
      .expect(400);

    expect(
      mockPaymentsService.handleWebhook,
    ).not.toHaveBeenCalled();
  });

  it('POST /payments/webhook - should reject missing transaction ID', async () => {
    await request(app.getHttpServer())
      .post('/payments/webhook')
      .set('x-webhook-secret', webhookSecret)
      .send({
        status: 'completed',
      })
      .expect(400);

    expect(
      mockPaymentsService.handleWebhook,
    ).not.toHaveBeenCalled();
  });

  it('POST /payments/webhook - should reject unexpected properties', async () => {
    await request(app.getHttpServer())
      .post('/payments/webhook')
      .set('x-webhook-secret', webhookSecret)
      .send({
        ...webhookDto,
        amount: 1,
      })
      .expect(400);

    expect(
      mockPaymentsService.handleWebhook,
    ).not.toHaveBeenCalled();
  });
});
