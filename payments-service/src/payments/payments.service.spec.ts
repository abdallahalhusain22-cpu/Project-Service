import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';

import { PaymentsService } from './payments.service';
import { Payment } from './schemas/payment.schema';

describe('PaymentsService', () => {
  let service: PaymentsService;

  const mockPayment = {
    _id: '6b1f9edfd553bbc90a222ce2',
    orderId: 'order-001',
    userId: 'user-001',
    amount: 500,
    currency: 'EGP',
    method: 'card',
    status: 'completed',
  };

  const mockPaymentModel = {
    find: jest.fn(),
    findById: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule =
      await Test.createTestingModule({
        providers: [
          PaymentsService,
          {
            provide: getModelToken(Payment.name),
            useValue: mockPaymentModel,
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
    mockPaymentModel.find.mockReturnValue({
      sort: jest.fn().mockReturnValue({
        exec: jest.fn(async () => [mockPayment]),
      }),
    });

    const result = await service.findAll();

    expect(result).toEqual([mockPayment]);
  });

  it('should return payment by ID', async () => {
    mockPaymentModel.findById.mockReturnValue({
      exec: jest.fn(async () => mockPayment),
    });

    const result = await service.findOne(
      mockPayment._id,
    );

    expect(result).toEqual(mockPayment);
  });

  it('should reject invalid payment ID', async () => {
    await expect(
      service.findOne('invalid-id'),
    ).rejects.toThrow(NotFoundException);
  });

  it('should throw error if payment does not exist', async () => {
    mockPaymentModel.findById.mockReturnValue({
      exec: jest.fn(async () => null),
    });

    await expect(
      service.findOne('000000000000000000000000'),
    ).rejects.toThrow(NotFoundException);
  });

  it('should return payments by user ID', async () => {
    mockPaymentModel.find.mockReturnValue({
      sort: jest.fn().mockReturnValue({
        exec: jest.fn(async () => [mockPayment]),
      }),
    });

    const result = await service.findByUser(
      'user-001',
    );

    expect(mockPaymentModel.find).toHaveBeenCalledWith({
      userId: 'user-001',
    });

    expect(result).toEqual([mockPayment]);
  });
});