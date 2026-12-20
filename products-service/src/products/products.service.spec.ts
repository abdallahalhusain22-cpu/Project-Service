import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ProductsService } from './products.service';
import { Product } from './product.schema';

describe('ProductsService', () => {
  let service: ProductsService;
  const mockProduct = {
    _id: '507f1f77bcf86cd799439011',
    name: 'Campus Hoodie',
    price: 450,
    stock: 10,
    category: 'Apparel',
  };

  const productModel = {
    find: jest.fn(() => ({ exec: jest.fn().mockResolvedValue([mockProduct]) })),
    findById: jest.fn(() => ({ exec: jest.fn().mockResolvedValue(mockProduct) })),
    create: jest.fn().mockResolvedValue(mockProduct),
    findByIdAndUpdate: jest.fn().mockResolvedValue({ ...mockProduct, stock: 5 }),
    findByIdAndDelete: jest.fn().mockResolvedValue(mockProduct),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: getModelToken(Product.name), useValue: productModel },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  it('lists all products', async () => {
    await expect(service.findAll()).resolves.toEqual([mockProduct]);
  });

  it('throws NotFoundException for invalid product id', async () => {
    await expect(service.findOne('bad-id')).rejects.toThrow(NotFoundException);
  });

  it('updates stock and emits SSE update', async () => {
    const emitted: unknown[] = [];
    const sub = service.getStockUpdates().subscribe((u) => emitted.push(u));
    const updated = await service.updateStock(mockProduct._id, 5);
    sub.unsubscribe();

    expect(updated.stock).toBe(5);
    expect(emitted).toEqual([
      { productId: mockProduct._id, name: 'Campus Hoodie', stock: 5 },
    ]);
  });
});
