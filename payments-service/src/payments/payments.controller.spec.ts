
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';

import {
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

import { jest } from '@jest/globals';

import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

import type { GatewayUser } from '../common/gateway-user.guard';

describe('PaymentsController', () => {
  let controller: PaymentsController;

  const webhookSecret = 'test-webhook-secret';

  const mockUser: GatewayUser = {
    id: 'user-001',
    email: 'test@example.com',
    name: 'Test User',
    role: 'customer',
  };

  const secondUser: GatewayUser = {
    id: 'user-002',
    email: 'second@example.com',
    name: 'Second User',
    role: 'customer',
  };

  const adminUser: GatewayUser = {
    id: 'admin-001',
    email: 'admin@example.com',
    name: 'Admin User',
    role: 'admin',
  };

  const mockPayment = {
    _id: '6b1f9edfd553bbc90a222ce2',
    orderId: 'order-001',
    userId: 'user-001',
    amount: 500,
    currency: 'EGP',
    method: 'card',
    status: 'completed',
  };

  const webhookDto = {
    transactionId: 'test-transaction',
    status: 'completed' as const,
  };

  const mockPaymentsService = {
    createForOrder: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    findByUser: jest.fn(),
    handleWebhook: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      if (key === 'PAYMENT_WEBHOOK_SECRET') {
        return webhookSecret;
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

  it('should create a payment for the authenticated user order', async () => {
    mockPaymentsService.createForOrder.mockReturnValue(
      Promise.resolve(mockPayment),
    );

    const dto = { orderId: 'order-001', method: 'card' as const };
    const result = await controller.create(dto, mockUser);

    expect(result).toEqual(mockPayment);
    expect(
      mockPaymentsService.createForOrder,
    ).toHaveBeenCalledWith(dto, mockUser);
  });

  it('should allow admins to return all payments', async () => {
    mockPaymentsService.findAll.mockReturnValue(
      Promise.resolve([mockPayment]),
    );

    const result = await controller.findAll(
      adminUser,
    );

    expect(result).toEqual([mockPayment]);

    expect(
      mockPaymentsService.findAll,
    ).toHaveBeenCalledTimes(1);
  });

  it('should reject customers accessing all payments', () => {
    expect(() =>
      controller.findAll(mockUser),
    ).toThrow(ForbiddenException);

    expect(
      mockPaymentsService.findAll,
    ).not.toHaveBeenCalled();
  });

  it('should allow users to access their own payment', async () => {
    mockPaymentsService.findOne.mockReturnValue(
      Promise.resolve(mockPayment),
    );

    const result = await controller.findOne(
      mockPayment._id,
      mockUser,
    );

    expect(result).toEqual(mockPayment);

    expect(
      mockPaymentsService.findOne,
    ).toHaveBeenCalledWith(mockPayment._id);
  });

  it('should reject access to another user payment', async () => {
    mockPaymentsService.findOne.mockReturnValue(
      Promise.resolve(mockPayment),
    );

    await expect(
      controller.findOne(
        mockPayment._id,
        secondUser,
      ),
    ).rejects.toThrow(NotFoundException);
  });

  it('should allow admins to access any payment', async () => {
    mockPaymentsService.findOne.mockReturnValue(
      Promise.resolve(mockPayment),
    );

    const result = await controller.findOne(
      mockPayment._id,
      adminUser,
    );

    expect(result).toEqual(mockPayment);
  });

  it('should return payments for the authenticated user', async () => {
    mockPaymentsService.findByUser.mockReturnValue(
      Promise.resolve([mockPayment]),
    );

    const result =
      await controller.findMyPayments(mockUser);

    expect(result).toEqual([mockPayment]);

    expect(
      mockPaymentsService.findByUser,
    ).toHaveBeenCalledWith(mockUser.id);
  });

  it('should return an empty list for a user without payments', async () => {
    mockPaymentsService.findByUser.mockReturnValue(
      Promise.resolve([]),
    );

    const result =
      await controller.findMyPayments(secondUser);

    expect(result).toEqual([]);

    expect(
      mockPaymentsService.findByUser,
    ).toHaveBeenCalledWith(secondUser.id);
  });

  it('should accept a valid webhook secret', async () => {
    mockPaymentsService.handleWebhook.mockReturnValue(
      Promise.resolve(mockPayment),
    );

    const result = await controller.handleWebhook(
      webhookSecret,
      webhookDto,
    );

    expect(result).toEqual(mockPayment);

    expect(
      mockPaymentsService.handleWebhook,
    ).toHaveBeenCalledWith(webhookDto);
  });

  it('should reject an invalid webhook secret', () => {
    expect(() =>
      controller.handleWebhook(
        'wrong-secret',
        webhookDto,
      ),
    ).toThrow(UnauthorizedException);

    expect(
      mockPaymentsService.handleWebhook,
    ).not.toHaveBeenCalled();
  });

  it('should reject a missing webhook secret', () => {
    expect(() =>
      controller.handleWebhook(
        '',
        webhookDto,
      ),
    ).toThrow(UnauthorizedException);

    expect(
      mockPaymentsService.handleWebhook,
    ).not.toHaveBeenCalled();
  });

  it('should reject an incorrect webhook secret of the same length', () => {
    expect(() =>
      controller.handleWebhook(
        'fake-webhook-secret',
        webhookDto,
      ),
    ).toThrow(UnauthorizedException);

    expect(
      mockPaymentsService.handleWebhook,
    ).not.toHaveBeenCalled();
  });

  it('should reject webhook requests when server secret is missing', () => {
    mockConfigService.get.mockReturnValueOnce(
      undefined,
    );

    expect(() =>
      controller.handleWebhook(
        webhookSecret,
        webhookDto,
      ),
    ).toThrow(UnauthorizedException);

    expect(
      mockPaymentsService.handleWebhook,
    ).not.toHaveBeenCalled();
  });
});
