import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { attachWsUpgrade, wsHttpMiddleware } from './realtime/ws-proxy.js';

if (existsSync('.env')) process.loadEnvFile('.env');

async function bootstrap() {
  // bodyParser is off: the gateway forwards the request body as it is.
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  const origins = (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim());
  app.enableCors({ origin: origins, credentials: true });

  // WebSocket forwarding: /ws/<service>/socket.io -> <service>/socket.io
  app.use(wsHttpMiddleware);
  attachWsUpgrade(app.getHttpServer());

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port, '0.0.0.0');
  console.log(`API Gateway running on http://localhost:${port}`);
}
await bootstrap();
