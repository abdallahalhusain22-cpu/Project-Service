import { Controller, Get } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';

@Controller('health')
export class HealthController {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  // GET /health -> used by the gateway's /health/services page
  @Get()
  check() {
    return {
      status: 'ok',
      service: 'analytics-service',
      mongodb: this.connection.readyState === 1 ? 'connected' : 'disconnected',
      time: new Date().toISOString(),
    };
  }
}
