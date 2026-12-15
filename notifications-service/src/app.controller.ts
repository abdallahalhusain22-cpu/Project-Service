import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'notifications-service',
      timestamp: new Date().toISOString(),
    };
  }
}