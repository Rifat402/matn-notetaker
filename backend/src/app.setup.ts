import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { BACKUP_MAX_BYTES } from '@matn/contracts';
import { json } from 'express';
import helmet from 'helmet';
import type { Env } from './config/env.schema.js';

export const API_PREFIX = 'api';

/** Everything main.ts and the API tests must share, so tests exercise the real pipeline. */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<Env, true>>(ConfigService);
  app.setGlobalPrefix(API_PREFIX, { exclude: ['health', 'ready'] });
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  app.use(helmet());
  app.use(cookieParser());
  // A backup holds every book a student pasted in, so restoring one may send far more than any other request.
  app.use(`/${API_PREFIX}/backup`, json({ limit: BACKUP_MAX_BYTES }));
  app.useBodyParser('json', { limit: '3mb' });
  if (config.get('TRUST_PROXY', { infer: true })) app.set('trust proxy', 1);
  const origins = config.get('CORS_ORIGINS', { infer: true });
  if (origins.length > 0) app.enableCors({ origin: origins, credentials: true });
  app.enableShutdownHooks();
}
