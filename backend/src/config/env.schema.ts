import { z } from 'zod';

const booleanFlag = z.stringbool();

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
  DATABASE_URL: z.url(),
  DATABASE_POOL_SIZE: z.coerce.number().int().min(1).max(100).default(10),
  /** HS256 needs at least 32 bytes of key material. */
  JWT_SECRET: z.string().min(32),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(24 * 90).default(24 * 7),
  COOKIE_SECURE: booleanFlag.default(true),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  TRUST_PROXY: booleanFlag.default(false),
  /** Sign-in and sign-up attempts per minute, per client. */
  AUTH_RATE_LIMIT: z.coerce.number().int().min(1).default(10),
  /** PDF exports per minute, per student. */
  EXPORT_RATE_LIMIT: z.coerce.number().int().min(1).default(10),
  /**
   * Where books come from: 'web' fetches pages from shamela.ws; 'library'
   * reads a local Shamela 4 library through the library-reader service.
   */
  SHAMELA_SOURCE: z.enum(['web', 'library']).default('web'),
  SHAMELA_LIBRARY_URL: z.url().default('http://library-reader:8091'),
  SHAMELA_BASE_URL: z.url().default('https://shamela.ws'),
  SHAMELA_USER_AGENT: z.string().min(1).default('MatnNotetaker/1.0 (self-hosted study notebook)'),
  SHAMELA_TIMEOUT_MS: z.coerce.number().int().min(1000).default(15_000),
  SHAMELA_MIN_INTERVAL_MS: z.coerce.number().int().min(0).default(1000),
  CHROMIUM_PATH: z.string().default('/usr/bin/chromium'),
});

export type Env = z.infer<typeof envSchema>;
