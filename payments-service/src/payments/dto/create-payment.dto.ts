import {
  IsString,
  IsNotEmpty,
  IsIn,
} from 'class-validator';

export class CreatePaymentDto {
  @IsString()
  @IsNotEmpty()
  orderId: string;

  @IsString()
  @IsIn(['card', 'cash', 'wallet'])
  method: 'card' | 'cash' | 'wallet';
}
