import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const port = process.env.PORT || 4007;

  await app.listen(port, '0.0.0.0');

  console.log(`Payments Service running on port ${port}`);
}

bootstrap();