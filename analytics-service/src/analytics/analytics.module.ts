import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ShopClient } from '../clients/shop.client.js';
import { AnalyticsController } from './analytics.controller.js';
import { AnalyticsService } from './analytics.service.js';
import { ShopEvent, ShopEventSchema } from './event.schema.js';

@Module({
  imports: [MongooseModule.forFeature([{ name: ShopEvent.name, schema: ShopEventSchema }])],
  controllers: [AnalyticsController],
  providers: [AnalyticsService, ShopClient],
})
export class AnalyticsModule {}
