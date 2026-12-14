import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller.js';
import { ProxyModule } from './proxy/proxy.module.js';

@Module({
  imports: [ProxyModule],
  controllers: [HealthController],
})
export class AppModule {}
