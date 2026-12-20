import { Test, TestingModule } from '@nestjs/testing';
import {
  getModelToken,
  getConnectionToken,
} from '@nestjs/mongoose';

import {
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';

import { jest } from '@jest/globals';

import { PaymentsService } from './payments.service';
import { Payment } from './schemas/payment.schema';
import { NotificationOutbox } from './schemas/notification-outbox.schema';

describe('PaymentsService', () => {
  let service: PaymentsService;

  const mockPayment = {
    _id: '507f1f77bcf86cd799439011',
    orderId: 'order-001',
    userId: 'user-001',
    amount: 500,
    currency: 'EGP',
    method: 'card',
    status: 'completed',
    transactionId: 'transaction-001',
  };

  const paymentModel = Object.assign(
    jest.fn((data: Record<string, unknown>) => ({
      ...data,
      save: jest.fn(async () => ({ _id: mockPayment._id, ...data })),
    })),
    {
      find: jest.fn(),
      findById: jest.fn(),
      findOne: jest.fn(),
      findOneAndUpdate: jest.fn(),
    },
  );

  const originalApiKey = process.env.INTERNAL_API_KEY;
  const originalOrdersSecret = process.env.ORDERS_SERVICE_SECRET;
  const originalOrdersUrl = process.env.ORDERS_SERVICE_URL;
  const originalFetch = global.fetch;

  const outboxModel = {
    updateOne: jest.fn(),
  };

  const session = {
    withTransaction: jest.fn(
      async (callback: () => Promise<unknown>) =>
        callback(),
    ),
    endSession: jest.fn(async () => undefined),
  };

  const connection = {
    startSession: jest.fn(async () => session),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    process.env.INTERNAL_API_KEY = 'test-internal-key';
    process.env.ORDERS_SERVICE_SECRET = 'test-orders-secret';
    process.env.ORDERS_SERVICE_URL = 'http://localhost:4006';
    global.fetch = jest.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({}),
    })) as unknown as typeof fetch;

    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          PaymentsService,
          {
            provide: getModelToken(Payment.name),
            useValue: paymentModel,
          },
          {
            provide: getModelToken(NotificationOutbox.name),
            useValue: outboxModel,
          },
          {
            provide: getConnectionToken(),
            useValue: connection,
          },
        ],
      }).compile();

    service = module.get<PaymentsService>(
      PaymentsService,
    );
  });

  afterEach(() => {
    if (originalApiKey === undefined) delete process.env.INTERNAL_API_KEY;
    else process.env.INTERNAL_API_KEY = originalApiKey;
    if (originalOrdersSecret === undefined) delete process.env.ORDERS_SERVICE_SECRET;
    else process.env.ORDERS_SERVICE_SECRET = originalOrdersSecret;
    if (originalOrdersUrl === undefined) delete process.env.ORDERS_SERVICE_URL;
    else process.env.ORDERS_SERVICE_URL = originalOrdersUrl;
    global.fetch = originalFetch;
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should return all payments', async () => {
    paymentModel.find.mockReturnValue({
      sort: jest.fn().mockReturnValue({
        exec: jest.fn(async () => [mockPayment]),
      }),
    });

    expect(await service.findAll()).toEqual([
      mockPayment,
    ]);
  });

  it('should return payment by ID', async () => {
    paymentModel.findById.mockReturnValue({
      exec: jest.fn(async () => mockPayment),
    });

    expect(
      await service.findOne(mockPayment._id),
    ).toEqual(mockPayment);
  });

  it('should reject invalid payment ID', async () => {
    await expect(
      service.findOne('invalid-id'),
    ).rejects.toThrow(NotFoundException);
  });

  it('should throw error if payment does not exist', async () => {
    paymentModel.findById.mockReturnValue({
      exec: jest.fn(async () => null),
    });

    await expect(
      service.findOne(mockPayment._id),
    ).rejects.toThrow(NotFoundException);
  });

  it('should return payments by user ID', async () => {
    paymentModel.find.mockReturnValue({
      sort: jest.fn().mockReturnValue({
        exec: jest.fn(async () => [mockPayment]),
      }),
    });

    expect(
      await service.findByUser('user-001'),
    ).toEqual([mockPayment]);

    expect(paymentModel.find).toHaveBeenCalledWith({
      userId: 'user-001',
    });
  });

  it('should create payment using verified order price and owner', async () => {
    (global.fetch as jest.Mock).mockImplementationOnce(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        _id: 'order-001',
        userId: 'user-001',
        totalPrice: 750,
        status: 'pending',
        isPaid: false,
      }),
    }));

    const created = await service.createForOrder(
      { orderId: 'order-001', method: 'card' },
      { id: 'user-001', role: 'customer' },
    );

    expect(created).toEqual(
      expect.objectContaining({
        orderId: 'order-001',
        userId: 'user-001',
        amount: 750,
        method: 'card',
        status: 'pending',
      }),
    );
  });

  it('should reject creating payment for another user order', async () => {
    (global.fetch as jest.Mock).mockImplementationOnce(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        _id: 'order-001',
        userId: 'user-001',
        totalPrice: 750,
        status: 'pending',
        isPaid: false,
      }),
    }));

    await expect(
      service.createForOrder(
        { orderId: 'order-001', method: 'card' },
        { id: 'user-002', role: 'customer' },
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('should complete payment and create outbox event', async () => {
    paymentModel.findOneAndUpdate.mockReturnValue({
      exec: jest.fn(async () => mockPayment),
    });

    const result = await service.handleWebhook({
      transactionId: 'transaction-001',
      status: 'completed',
    });

    expect(result).toEqual(mockPayment);

    expect(outboxModel.updateOne).toHaveBeenCalledWith(
      {
        eventId: 'payment-transaction-001-completed',
      },
      expect.objectContaining({
        $setOnInsert: expect.objectContaining({
          status: 'pending',
          attempts: 0,
        }),
      }),
      {
        upsert: true,
        session,
      },
    );

    expect(session.endSession).toHaveBeenCalled();
    expect(global.fetch).toHaveBeenCalledWith(
      'http://localhost:4006/orders/internal/order-001/paid',
      expect.objectContaining({
        method: 'PATCH',
        headers: {
          'x-api-key': 'test-internal-key',
          'x-service-secret': 'test-orders-secret',
        },
      }),
    );
  });

  it('should reject unknown transaction', async () => {
    paymentModel.findOneAndUpdate.mockReturnValue({
      exec: jest.fn(async () => null),
    });

    paymentModel.findOne.mockReturnValue({
      session: jest.fn().mockReturnValue({
        exec: jest.fn(async () => null),
      }),
    });

    await expect(
      service.handleWebhook({
        transactionId: 'unknown-transaction',
        status: 'completed',
      }),
    ).rejects.toThrow(NotFoundException);

    expect(outboxModel.updateOne).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalled();
  });

  it('should reject conflicting payment status', async () => {
    paymentModel.findOneAndUpdate.mockReturnValue({
      exec: jest.fn(async () => null),
    });

    paymentModel.findOne.mockReturnValue({
      session: jest.fn().mockReturnValue({
        exec: jest.fn(async () => mockPayment),
      }),
    });

    await expect(
      service.handleWebhook({
        transactionId: 'transaction-001',
        status: 'failed',
      }),
    ).rejects.toThrow(ConflictException);

    expect(outboxModel.updateOne).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalled();
  });
});
