import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { AuditLoggingInterceptor } from './common/audit-logging.interceptor.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true }),
  );
  app.useGlobalInterceptors(new AuditLoggingInterceptor());

  const port = Number(process.env.PORT ?? 4003);
  await app.listen(port);
}

bootstrap();