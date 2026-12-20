import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { CartService } from './cart.service';
import { Order } from '../orders/order.schema';

describe('CartService', () => {
  let service: CartService;
  const orderModel = {
    findOne: jest.fn(() => ({ exec: jest.fn().mockResolvedValue(null) })),
    create: jest.fn(),
    findOneAndDelete: jest.fn(() => ({ exec: jest.fn().mockResolvedValue(null) })),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartService,
        { provide: getModelToken(Order.name), useValue: orderModel },
      ],
    }).compile();

    service = module.get<CartService>(CartService);
  });

  it('reads and clears only documents with status cart (never pending orders)', async () => {
    await service.getCart('user-1');
    expect(orderModel.findOne).toHaveBeenCalledWith({
      userId: 'user-1',
      isPaid: false,
      status: 'cart',
    });

    await service.clearCart('user-1');
    expect(orderModel.findOneAndDelete).toHaveBeenCalledWith({
      userId: 'user-1',
      isPaid: false,
      status: 'cart',
    });
  });
});
