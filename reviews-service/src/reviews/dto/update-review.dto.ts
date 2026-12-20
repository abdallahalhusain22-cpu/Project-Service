import { Transform } from 'class-transformer';
import { IsInt, IsString, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { trim } from './create-review.dto.js';

// Not IsOptional: that one also accepts null, and a review cannot have an empty rating.
const wasSent = (_dto: object, value: unknown) => value !== undefined;

// Body of PATCH /reviews/:id. The product of a review never changes.
export class UpdateReviewDto {
  @ValidateIf(wasSent)
  @IsInt({ message: 'rating must be a whole number from 1 to 5' })
  @Min(1)
  @Max(5)
  rating?: number;

  @ValidateIf(wasSent)
  @IsString()
  @Transform(trim)
  @MaxLength(500)
  comment?: string;
}
