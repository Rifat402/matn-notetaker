import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Env } from '../config/env.schema.js';

@Global()
@Module({
  imports: [
    DrizzleModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        db: drizzle({
          connection: {
            connectionString: config.get('DATABASE_URL', { infer: true }),
            max: config.get('DATABASE_POOL_SIZE', { infer: true }),
          },
        }),
      }),
    }),
  ],
  exports: [DrizzleModule],
})
export class DatabaseModule {}
