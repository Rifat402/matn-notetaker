import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AnnotationsModule } from './annotations/annotations.module.js';
import { AuthModule } from './auth/auth.module.js';
import { BooksModule } from './books/books.module.js';
import { envSchema } from './config/env.schema.js';
import { DatabaseModule } from './database/database.module.js';
import { ExportsModule } from './exports/exports.module.js';
import { FoldersModule } from './folders/folders.module.js';
import { HealthModule } from './health/health.module.js';
import { ImportsModule } from './imports/imports.module.js';
import { BackupModule } from './backup/backup.module.js';
import { NotebooksModule } from './notebooks/notebooks.module.js';
import { ReviewModule } from './review/review.module.js';
import { RateLimitModule } from './rate-limit/rate-limit.module.js';
import { ShelfModule } from './shelf/shelf.module.js';
import { SourcesModule } from './sources/sources.module.js';
import { TagsModule } from './tags/tags.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: envSchema }),
    DatabaseModule,
    // Global guards run in import order: authentication first, then rate limiting per user.
    AuthModule,
    RateLimitModule,
    HealthModule,
    BooksModule,
    ImportsModule,
    ShelfModule,
    FoldersModule,
    TagsModule,
    AnnotationsModule,
    NotebooksModule,
    ReviewModule,
    BackupModule,
    ExportsModule,
    SourcesModule,
  ],
})
export class AppModule {}
