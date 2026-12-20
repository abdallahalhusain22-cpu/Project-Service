import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { trim } from './create-review.dto.js';

// Body of PATCH /reviews/:id. The product of a review never changes.
export class UpdateReviewDto {
  @IsOptional()
  @IsInt({ message: 'rating must be a whole number from 1 to 5' })
  @Min(1)
  @Max(5)
  rating?: number;

  @IsOptional()
  @IsString()
  @Transform(trim)
  @MaxLength(500)
  comment?: string;
}
