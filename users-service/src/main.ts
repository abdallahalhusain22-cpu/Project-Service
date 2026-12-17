import './env.js'; // first: loads .env before the modules read it
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './common/all-exceptions.filter.js';
import { ResponseTimeInterceptor } from './common/response-time.interceptor.js';
import { env } from './env.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Pipe: checks every body against its DTO and drops unknown fields.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new ResponseTimeInterceptor());

  // No CORS: the browser reaches this service only through the API Gateway (HTTP and Socket.IO).
  await app.listen(env.port, '0.0.0.0');
  console.log(`Users service running on http://localhost:${env.port}`);
}
await bootstrap();
