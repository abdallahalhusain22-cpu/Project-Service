import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

// Collection "reviews" in the reviews database.
// productName and userName are copies taken when the review is written, so a list of reviews
// needs no extra call to products-service or users-service.
@Schema({ collection: 'reviews', timestamps: true, versionKey: false })
export class Review {
  @Prop({ type: String, required: true })
  productId: string;

  @Prop({ type: String, required: true })
  productName: string;

  @Prop({ type: String, required: true })
  userId: string;

  @Prop({ type: String, required: true })
  userName: string;

  @Prop({ type: Number, required: true, min: 1, max: 5 })
  rating: number;

  @Prop({ type: String, default: '' })
  comment: string;

  createdAt?: Date;
  updatedAt?: Date;
}

export type ReviewDocument = HydratedDocument<Review>;
export const ReviewSchema = SchemaFactory.createForClass(Review);

// One review per user per product. The database enforces it, so two fast clicks cannot save two.
ReviewSchema.index({ productId: 1, userId: 1 }, { unique: true });
ReviewSchema.index({ createdAt: -1 });

export type PublicReview = {
  id: string;
  productId: string;
  productName: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt?: Date;
  updatedAt?: Date;
};

export function toPublicReview(r: Review & { _id: unknown }): PublicReview {
  return {
    id: String(r._id),
    productId: r.productId,
    productName: r.productName,
    userId: r.userId,
    userName: r.userName,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}
