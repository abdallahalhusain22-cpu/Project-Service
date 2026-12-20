import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, Matches, Max, Min } from 'class-validator';
import { PRODUCT_ID, lowerCase } from './create-review.dto.js';

// Query of GET /reviews?productId=...&page=1&pageSize=20
export class ListReviewsDto {
  @IsOptional()
  @Transform(lowerCase)
  @Matches(PRODUCT_ID, { message: 'productId is not valid' })
  productId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  pageSize: number = 20;
}
