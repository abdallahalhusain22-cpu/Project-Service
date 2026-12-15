import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException } from '@nestjs/common';
import { jest } from '@jest/globals';

import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

describe('PaymentsController', () => {
  let controller: PaymentsController;

  const mockPayment = {
    _id: '6b1f9edfd553bbc90a222ce2',
    orderId: 'order-001',
    userId: 'user-001',
    amount: 500,
    currency: 'EGP',
    method: 'card',
    status: 'completed',
  };

  const mockPaymentsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    findByUser: jest.fn(),
    handleWebhook: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'PAYMENT_WEBHOOK_SECRET') {
        return 'test-webhook-secret';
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
        controllers: [PaymentsController],
        providers: [
          {
            provide: PaymentsService,
            useValue: mockPaymentsService,
          },
          {
            provide: ConfigService,
            useValue: mockConfigService,
          },
        ],
      }).compile();

    controller = module.get<PaymentsController>(
      PaymentsController,
    );
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should create a payment', async () => {
    const dto = {
      orderId: 'order-001',
      userId: 'user-001',
      amount: 500,
      method: 'card',
    };

    mockPaymentsService.create.mockReturnValue(
      Promise.resolve(mockPayment),
    );

    const result = await controller.create(dto);

    expect(mockPaymentsService.create)
      .toHaveBeenCalledWith(dto);

    expect(result).toEqual(mockPayment);
  });

  it('should return all payments', async () => {
    mockPaymentsService.findAll.mockReturnValue(
      Promise.resolve([mockPayment]),
    );

    expect(await controller.findAll())
      .toEqual([mockPayment]);
  });

  it('should return payment by ID', async () => {
    mockPaymentsService.findOne.mockReturnValue(
      Promise.resolve(mockPayment),
    );

    expect(await controller.findOne(mockPayment._id))
      .toEqual(mockPayment);
  });

  it('should return payments by user ID', async () => {
    mockPaymentsService.findByUser.mockReturnValue(
      Promise.resolve([mockPayment]),
    );

    expect(await controller.findByUser('user-001'))
      .toEqual([mockPayment]);
  });

  it('should accept a valid webhook secret', async () => {
    const dto = {
      transactionId: 'test-transaction',
      status: 'completed',
    };

    mockPaymentsService.handleWebhook.mockReturnValue(
      Promise.resolve(mockPayment),
    );

    const result = await controller.handleWebhook(
      'test-webhook-secret',
      dto,
    );

    expect(mockPaymentsService.handleWebhook)
      .toHaveBeenCalledWith(dto);

    expect(result).toEqual(mockPayment);
  });

  it('should reject an invalid webhook secret', () => {
    expect(() =>
      controller.handleWebhook('wrong-secret', {
        transactionId: 'test-transaction',
        status: 'completed',
      }),
    ).toThrow(UnauthorizedException);

    expect(mockPaymentsService.handleWebhook)
      .not.toHaveBeenCalled();
  });
});