import dns from 'node:dns';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  if (process.platform === 'win32') {
    dns.setServers(['8.8.8.8', '8.8.4.4']);
  }

  const app = await NestFactory.create(AppModule);
  const port = process.env.PORT || 4006;

  await app.listen(port, '0.0.0.0');
  console.log(`Orders Service running on port ${port}`);
}

bootstrap();