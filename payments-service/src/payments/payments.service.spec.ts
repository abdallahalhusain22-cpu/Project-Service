import { Test, TestingModule } from '@nestjs/testing';
import {
  getModelToken,
  getConnectionToken,
} from '@nestjs/mongoose';

import {
  NotFoundException,
  ConflictException,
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

  const paymentModel = {
    find: jest.fn(),
    findById: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
  };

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