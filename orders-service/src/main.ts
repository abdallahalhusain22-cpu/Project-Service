import dns from 'node:dns';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { ResponseTimeInterceptor } from './common/response-time.interceptor';

async function bootstrap() {
  if (process.platform === 'win32') {
    dns.setServers(['8.8.8.8', '8.8.4.4']);
  }

  const app = await NestFactory.create(AppModule);
  app.useGlobalInterceptors(new ResponseTimeInterceptor());
  app.useGlobalFilters(new AllExceptionsFilter());

  const port = process.env.PORT || 4006;

  await app.listen(port, '0.0.0.0');
  console.log(`Orders Service running on port ${port}`);
}

bootstrap();
