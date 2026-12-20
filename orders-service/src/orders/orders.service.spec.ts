import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { NotFoundException } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { Order } from './order.schema';
import { AnalyticsClient } from './analytics.client';

describe('OrdersService', () => {
  let service: OrdersService;
  const orderId = '507f1f77bcf86cd799439011';
  const mockOrder = {
    _id: orderId,
    userId: 'user-1',
    items: [{ productId: 'p1', name: 'Hoodie', price: 300, quantity: 2 }],
    totalPrice: 600,
    status: 'pending',
    isPaid: false,
  };

  const orderModel = {
    create: jest.fn().mockResolvedValue(mockOrder),
    find: jest.fn(() => ({
      sort: jest.fn(() => ({
        exec: jest.fn().mockResolvedValue([mockOrder]),
      })),
    })),
    findOne: jest.fn(() => ({ exec: jest.fn().mockResolvedValue(mockOrder) })),
    findOneAndUpdate: jest.fn(() => ({
      exec: jest.fn().mockResolvedValue({ ...mockOrder, status: 'paid', isPaid: true }),
    })),
  };

  const analyticsClient = {
    orderCreated: jest.fn().mockResolvedValue(undefined),
    orderPaid: jest.fn().mockResolvedValue(undefined),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        { provide: getModelToken(Order.name), useValue: orderModel },
        { provide: AnalyticsClient, useValue: analyticsClient },
      ],
    }).compile();

    service = module.get<OrdersService>(OrdersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('lists only non-cart orders for a user', async () => {
    await expect(service.findAll('user-1')).resolves.toEqual([mockOrder]);
    expect(orderModel.find).toHaveBeenCalledWith({
      userId: 'user-1',
      status: { $ne: 'cart' },
    });
  });

  it('rejects invalid order ids with NotFoundException', async () => {
    await expect(service.findOne('bad-id', 'user-1')).rejects.toThrow(NotFoundException);
    await expect(service.markAsPaid('bad-id')).rejects.toThrow(NotFoundException);
  });

  it('marks order paid and notifies analytics', async () => {
    const paid = await service.markAsPaid(orderId);
    expect(paid.isPaid).toBe(true);
    expect(paid.status).toBe('paid');
    expect(analyticsClient.orderPaid).toHaveBeenCalledWith(paid);
  });
});
