import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { Model } from 'mongoose';
import type { AnalyticsClient } from '../clients/analytics.client.js';
import type { ProductsClient } from '../clients/products.client.js';
import type { GatewayUser } from '../common/gateway-auth.js';
import { CreateReviewDto } from './dto/create-review.dto.js';
import { UpdateReviewDto } from './dto/update-review.dto.js';
import type { Review } from './review.schema.js';
import { ReviewsService, oneDecimal } from './reviews.service.js';

const PRODUCT = '64b000000000000000000001';
const REVIEW = '64b0000000000000000000aa';
const mona: GatewayUser = { id: 'u1', email: 'mona@msa.edu', name: 'Mona', role: 'customer' };
const omar: GatewayUser = { id: 'u2', email: 'omar@msa.edu', name: 'Omar', role: 'customer' };
const admin: GatewayUser = { id: 'u9', email: 'admin@msa.edu', name: 'Admin', role: 'admin' };

const saved = { _id: REVIEW, productId: PRODUCT, productName: 'Hoodie', userId: 'u1', userName: 'Mona', rating: 5, comment: 'Warm' };
const lean = <T>(value: T) => ({ lean: () => Promise.resolve(value) });

function setup(found: unknown = saved) {
  const model = {
    create: vi.fn((doc: object) => Promise.resolve({ _id: REVIEW, ...doc })),
    findById: vi.fn(() => lean(found)),
    findByIdAndUpdate: vi.fn((_id: string, change: { $set: object }) => lean({ ...saved, ...change.$set })),
    deleteOne: vi.fn(() => Promise.resolve({ deletedCount: 1 })),
  };
  const products = { findOne: vi.fn(() => Promise.resolve({ id: PRODUCT, name: 'Hoodie' })) };
  const analytics = { reviewCreated: vi.fn(() => Promise.resolve()) };
  const service = new ReviewsService(
    model as unknown as Model<Review>,
    products as unknown as ProductsClient,
    analytics as unknown as AnalyticsClient,
  );
  return { service, model, products, analytics };
}

describe('ReviewsService', () => {
  it('saves the user from the token and the product name from products-service, then tells analytics', async () => {
    const { service, model, analytics } = setup();
    const review = await service.create(mona, { productId: PRODUCT, rating: 5, comment: 'Warm' });
    expect(model.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u1', userName: 'Mona', productName: 'Hoodie', rating: 5 }),
    );
    expect(review.id).toBe(REVIEW);
    expect(analytics.reviewCreated).toHaveBeenCalledWith(review);
  });

  it('saves nothing when the product does not exist', async () => {
    const { service, model, products, analytics } = setup();
    products.findOne.mockRejectedValueOnce(new NotFoundException('Product not found'));
    await expect(service.create(mona, { productId: PRODUCT, rating: 4 })).rejects.toBeInstanceOf(NotFoundException);
    expect(model.create).not.toHaveBeenCalled();
    expect(analytics.reviewCreated).not.toHaveBeenCalled();
  });

  it('lets only the author edit, not even an admin', async () => {
    const { service, model } = setup();
    expect((await service.update(REVIEW, mona, { rating: 3 })).rating).toBe(3);
    await expect(service.update(REVIEW, omar, { rating: 1 })).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.update(REVIEW, admin, { rating: 1 })).rejects.toBeInstanceOf(ForbiddenException);
    expect(model.findByIdAndUpdate).toHaveBeenCalledTimes(1);
  });

  it('lets the author or an admin delete, nobody else', async () => {
    const { service, model } = setup();
    await expect(service.remove(REVIEW, omar)).rejects.toBeInstanceOf(ForbiddenException);
    expect(model.deleteOne).not.toHaveBeenCalled();
    await service.remove(REVIEW, mona);
    await service.remove(REVIEW, admin);
    expect(model.deleteOne).toHaveBeenCalledTimes(2);
  });

  it('answers 404 for a review that does not exist', async () => {
    const { service } = setup(null);
    await expect(service.remove(REVIEW, mona)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rounds averages to one decimal, and no reviews is 0', () => {
    expect(oneDecimal(4.3333)).toBe(4.3);
    expect(oneDecimal(4.25)).toBe(4.3);
    expect(oneDecimal(null)).toBe(0);
  });
});

describe('review DTOs', () => {
  const errors = (dto: new () => object, body: object) => validateSync(plainToInstance(dto, body)).map((e) => e.property);

  it('saves a product id in small letters, so writing it in capitals is not a second review', () => {
    const dto = plainToInstance(CreateReviewDto, { productId: '64B0000000000000000000AA', rating: 5 });
    expect(validateSync(dto)).toHaveLength(0);
    expect(dto.productId).toBe('64b0000000000000000000aa');
    expect(errors(CreateReviewDto, { productId: '0x0000000000000000000001', rating: 5 })).toEqual(['productId']);
  });

  it('lets an edit leave a field out, but not empty it with null', () => {
    expect(errors(UpdateReviewDto, {})).toEqual([]);
    expect(errors(UpdateReviewDto, { comment: '' })).toEqual([]);
    expect(errors(UpdateReviewDto, { rating: null, comment: null })).toEqual(['rating', 'comment']);
  });
});
