import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get()
  getHello() {
    return 'Products Service is running!';
  }

  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'products-service',
    };
  }
}