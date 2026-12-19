import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { API_PREFIX } from './app.setup.js';

export function setupOpenApi(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Matn Notetaker API')
    .setDescription('Shamela import, annotations, the notes index and PDF export.')
    .setVersion('1.0')
    .addCookieAuth('matn_session')
    .build();
  SwaggerModule.setup(`${API_PREFIX}/docs`, app, () => SwaggerModule.createDocument(app, config));
}
