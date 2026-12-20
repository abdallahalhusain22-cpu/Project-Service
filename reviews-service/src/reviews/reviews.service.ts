import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { AnalyticsClient } from '../clients/analytics.client.js';
import { ProductsClient } from '../clients/products.client.js';
import type { GatewayUser } from '../common/gateway-auth.js';
import type { CreateReviewDto } from './dto/create-review.dto.js';
import type { ListReviewsDto } from './dto/list-reviews.dto.js';
import type { UpdateReviewDto } from './dto/update-review.dto.js';
import { Review, toPublicReview, type PublicReview } from './review.schema.js';

export type ReviewPage = { items: PublicReview[]; total: number; page: number; pages: number };
export type ReviewStats = { count: number; average: number };
export type ProductRating = { productId: string; productName: string; count: number; average: number };

// 4.333333 -> 4.3
export const oneDecimal = (value: number | null | undefined) => Math.round((value ?? 0) * 10) / 10;

@Injectable()
export class ReviewsService {
  constructor(
    @InjectModel(Review.name) private readonly reviews: Model<Review>,
    private readonly products: ProductsClient,
    private readonly analytics: AnalyticsClient,
  ) {}

  // Newest first, one page at a time
  async list({ productId, page, pageSize }: ListReviewsDto): Promise<ReviewPage> {
    const filter = productId ? { productId } : {};
    const [items, total] = await Promise.all([
      this.reviews
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      this.reviews.countDocuments(filter),
    ]);
    return { items: items.map(toPublicReview), total, page, pages: Math.max(1, Math.ceil(total / pageSize)) };
  }

  async mine(userId: string): Promise<PublicReview[]> {
    const reviews = await this.reviews.find({ userId }).sort({ createdAt: -1 }).lean();
    return reviews.map(toPublicReview);
  }

  // All reviews together
  async stats(): Promise<ReviewStats> {
    const [row] = await this.reviews.aggregate<ReviewStats>([
      { $group: { _id: null, count: { $sum: 1 }, average: { $avg: '$rating' } } },
    ]);
    return { count: row?.count ?? 0, average: oneDecimal(row?.average) };
  }

  // Average rating of every reviewed product, best first
  async summary(): Promise<ProductRating[]> {
    const rows = await this.reviews.aggregate<{ _id: string; productName: string; count: number; average: number }>([
      { $sort: { createdAt: 1 } },
      { $group: { _id: '$productId', productName: { $last: '$productName' }, count: { $sum: 1 }, average: { $avg: '$rating' } } },
      { $sort: { average: -1, count: -1 } },
    ]);
    return rows.map((r) => ({ productId: r._id, productName: r.productName, count: r.count, average: oneDecimal(r.average) }));
  }

  // A second review of the same product is turned into 409 by AllExceptionsFilter.
  async create(user: GatewayUser, dto: CreateReviewDto): Promise<PublicReview> {
    const product = await this.products.findOne(dto.productId);
    const saved = await this.reviews.create({
      productId: product.id,
      productName: product.name,
      userId: user.id,
      userName: user.name || 'Customer',
      rating: dto.rating,
      comment: dto.comment ?? '',
    });
    const review = toPublicReview(saved);
    void this.analytics.reviewCreated(review); // not awaited: the customer does not wait for the dashboard
    return review;
  }

  // Only the author can change a review
  async update(id: string, user: GatewayUser, dto: UpdateReviewDto): Promise<PublicReview> {
    const review = await this.findOrFail(id);
    if (review.userId !== user.id) throw new ForbiddenException('You can only edit your own review');
    const changes = Object.fromEntries(Object.entries(dto).filter(([, v]) => v !== undefined));
    const updated = await this.reviews
      .findByIdAndUpdate(id, { $set: changes }, { returnDocument: 'after', runValidators: true })
      .lean();
    if (!updated) throw new NotFoundException('Review not found');
    return toPublicReview(updated);
  }

  // The author, or an admin (to remove a bad review)
  async remove(id: string, user: GatewayUser): Promise<void> {
    const review = await this.findOrFail(id);
    if (review.userId !== user.id && user.role !== 'admin') {
      throw new ForbiddenException('You can only delete your own review');
    }
    await this.reviews.deleteOne({ _id: id });
  }

  private async findOrFail(id: string) {
    const review = await this.reviews.findById(id).lean();
    if (!review) throw new NotFoundException('Review not found');
    return review;
  }
}
