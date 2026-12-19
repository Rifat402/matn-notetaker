import { ConsoleLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configureApp } from './app.setup.js';
import type { Env } from './config/env.schema.js';
import { setupOpenApi } from './openapi.js';

async function bootstrap(): Promise<void> {
  const production = process.env.NODE_ENV === 'production';
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: new ConsoleLogger({
      json: production,
      logLevels: production ? ['log', 'warn', 'error', 'fatal'] : undefined,
    }),
  });
  configureApp(app);
  setupOpenApi(app);
  const server = app.getHttpServer();
  // Outlive the reverse proxy's idle keep-alive so it never reuses a closed socket.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 66_000;
  await app.listen(app.get<ConfigService<Env, true>>(ConfigService).get('PORT'), '0.0.0.0');
}

await bootstrap();
