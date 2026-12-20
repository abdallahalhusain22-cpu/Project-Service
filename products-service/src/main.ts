import dns from 'node:dns';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';
import { ResponseTimeInterceptor } from './common/response-time.interceptor.js';

async function bootstrap() {
  if (process.platform === 'win32') {
    dns.setServers(['8.8.8.8', '8.8.4.4']);
  }

  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalInterceptors(new ResponseTimeInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  const port = process.env.PORT ?? 4003;
  await app.listen(port, '0.0.0.0');
  console.log(`Products Service running on port ${port}`);
}

bootstrap();
