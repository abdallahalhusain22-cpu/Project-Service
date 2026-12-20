import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

export const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

// MongoDB reads an id in capital letters as the same id. We save it in small letters only, so nobody
// can review a product twice by writing its id differently.
export const PRODUCT_ID = /^[0-9a-f]{24}$/;
export const lowerCase = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.toLowerCase() : value);

// Body of POST /reviews. The user comes from the token and the product name from products-service,
// so neither can be faked here.
export class CreateReviewDto {
  @Transform(lowerCase)
  @Matches(PRODUCT_ID, { message: 'productId is not valid' })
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
