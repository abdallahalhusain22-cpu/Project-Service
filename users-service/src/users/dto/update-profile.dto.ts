import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

// Body of PATCH /users/me. Every field is optional. Name and email come from auth-service.
export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @Transform(trim)
  @Matches(/^$|^\+?[0-9 ]{7,15}$/, { message: 'phone must be 7 to 15 digits, can start with +' })
  phone?: string;

  @IsOptional()
  @IsString()
  @Transform(trim)
  @MaxLength(60)
  faculty?: string;

  @IsOptional()
  @IsString()
  @Transform(trim)
  @MaxLength(300)
  bio?: string;
}
