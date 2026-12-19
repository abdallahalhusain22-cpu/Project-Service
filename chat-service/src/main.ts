import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module.js';
import { ChatExceptionFilter } from './chat/chat-exception.filter.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new ChatExceptionFilter())

  const port = Number(process.env.PORT || 4009);
  await app.listen(port, '0.0.0.0');
  console.log(`chat-service running on http://0.0.0.0:${port}`);
}
bootstrap();