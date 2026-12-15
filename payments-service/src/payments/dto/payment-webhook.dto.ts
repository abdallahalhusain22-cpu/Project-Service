import {
  IsString,
  IsNotEmpty,
  IsIn,
} from 'class-validator';

export class PaymentWebhookDto {
  @IsString()
  @IsNotEmpty()
  transactionId: string;

  @IsString()
  @IsIn(['completed', 'failed'])
  status: string;
}