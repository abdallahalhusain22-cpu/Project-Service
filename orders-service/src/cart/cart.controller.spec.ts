import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';

describe('CartController', () => {
  let controller: CartController;
  const cartService = {
    getCart: jest.fn(),
    addToCart: jest.fn(),
    clearCart: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CartController],
      providers: [{ provide: CartService, useValue: cartService }],
    }).compile();

    controller = module.get<CartController>(CartController);
  });

  it('allows owner to read own cart and blocks other users', () => {
    const user = { id: 'u-1', email: 'a@msa.edu', name: 'A', role: 'customer' as const };
    controller.getCart('u-1', user);
    expect(cartService.getCart).toHaveBeenCalledWith('u-1');

    expect(() => controller.getCart('u-2', user)).toThrow(ForbiddenException);
  });
});
