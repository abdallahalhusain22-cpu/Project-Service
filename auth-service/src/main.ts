import './env.js'; // first: loads .env before the modules read it
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { MongoDuplicateKeyFilter } from './common/mongo-duplicate.filter.js';
import { NoStoreInterceptor } from './common/no-store.interceptor.js';
import { env } from './env.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Pipe: checks every body against its DTO and drops unknown fields.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new MongoDuplicateKeyFilter());
  app.useGlobalInterceptors(new NoStoreInterceptor());

  // No CORS: the browser never calls this service directly, only through the API Gateway.
  await app.listen(env.port, '0.0.0.0');
  console.log(`Auth service running on http://localhost:${env.port}`);
}
await bootstrap();
