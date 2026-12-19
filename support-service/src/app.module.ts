import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RequestIdMiddleware } from './common/request-id.middleware.js';
import { TicketsModule } from './tickets/tickets.module.js';
import { ConfigModule } from "@nestjs/config";
import { HealthController } from './health.controller.js';

@Module({
  imports: [
    ConfigModule.forRoot({isGlobal: true}),
    MongooseModule.forRoot(
      process.env.MONGODB_URI ?? 'mongodb://localhost:27017/campus_tickets',
    ),
    TicketsModule,
  ],
  controllers: [HealthController]
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}