import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { Payment, PaymentSchema } from './schemas/payment.schema';
import { ApiKeyGuard } from './guards/api-key.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Payment.name,
        schema: PaymentSchema,
      },
    ]),
  ],
  controllers: [PaymentsController],
  providers: [
    PaymentsService,
    ApiKeyGuard,
    ResponseInterceptor,
  ],
})
export class PaymentsModule {}