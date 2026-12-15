import {
  IsString,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsIn,
} from 'class-validator';

export class CreatePaymentDto {
  @IsString()
  @IsNotEmpty()
  orderId: string;

  @IsString()
  @IsNotEmpty()
  userId: string;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount: number;

  @IsString()
  @IsIn(['card', 'cash', 'wallet'])
  method: string;
}