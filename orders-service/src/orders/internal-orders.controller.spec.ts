import { UnauthorizedException } from '@nestjs/common';
import { InternalOrdersController } from './internal-orders.controller';

describe('InternalOrdersController', () => {
  const originalKey = process.env.INTERNAL_API_KEY;
  const originalSecret = process.env.ORDERS_SERVICE_SECRET;
  const ordersService = {
    findOneInternal: jest.fn().mockResolvedValue({ _id: 'o1', totalPrice: 100 }),
    markAsPaid: jest.fn().mockResolvedValue({ _id: 'o1', isPaid: true }),
  };

  let controller: InternalOrdersController;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.INTERNAL_API_KEY = 'gw-key';
    process.env.ORDERS_SERVICE_SECRET = 'orders-secret';
    controller = new InternalOrdersController(ordersService as never);
  });

  afterEach(() => {
    if (originalKey === undefined) delete process.env.INTERNAL_API_KEY;
    else process.env.INTERNAL_API_KEY = originalKey;
    if (originalSecret === undefined) delete process.env.ORDERS_SERVICE_SECRET;
    else process.env.ORDERS_SERVICE_SECRET = originalSecret;
  });

  it('rejects requests that only have x-api-key (guest through gateway)', () => {
    expect(() => controller.markAsPaid('o1', 'gw-key', undefined)).toThrow(
      UnauthorizedException,
    );
    expect(() => controller.findOneInternal('o1', 'gw-key', 'wrong')).toThrow(
      UnauthorizedException,
    );
    expect(ordersService.markAsPaid).not.toHaveBeenCalled();
  });

  it('allows requests with both x-api-key and x-service-secret', async () => {
    await expect(
      controller.findOneInternal('o1', 'gw-key', 'orders-secret'),
    ).resolves.toEqual({ _id: 'o1', totalPrice: 100 });

    await expect(
      controller.markAsPaid('o1', 'gw-key', 'orders-secret'),
    ).resolves.toEqual({ _id: 'o1', isPaid: true });
  });
});
