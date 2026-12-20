import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AnalyticsModule } from './analytics/analytics.module.js';
import { LoggerMiddleware } from './common/logger.middleware.js';
import { env } from './env.js';
import { HealthController } from './health/health.controller.js';

@Module({
  imports: [MongooseModule.forRoot(env.mongoUri), AnalyticsModule],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('{*path}');
  }
}
