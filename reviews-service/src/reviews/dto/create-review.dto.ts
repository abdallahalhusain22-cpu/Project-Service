import { Transform } from 'class-transformer';
import { IsInt, IsMongoId, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

// Body of POST /reviews. The user comes from the token and the product name from products-service,
// so neither can be faked here.
export class CreateReviewDto {
  @IsMongoId({ message: 'productId is not valid' })
  productId: string;

  @IsInt({ message: 'rating must be a whole number from 1 to 5' })
  @Min(1)
  @Max(5)
  rating: number;

  @IsOptional()
  @IsString()
  @Transform(trim)
  @MaxLength(500)
  comment?: string;
}
