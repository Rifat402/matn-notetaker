import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { PasswordHasher } from '@nestjs/authentication';
import { getDrizzleToken } from '@nestjs/drizzle';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import request from 'supertest';
import { AppModule } from '../../src/app.module.js';
import { configureApp } from '../../src/app.setup.js';
import type { Database } from '../../src/database/database.js';
import { MIGRATIONS_FOLDER } from '../../src/database/migrations-folder.js';
import { PdfRenderer } from '../../src/exports/pdf-renderer.js';
import { ShamelaCatalog } from '../../src/shamela/shamela-catalog.js';
import { ShamelaGateway } from '../../src/shamela/shamela.gateway.js';
import { WholeBookSource } from '../../src/shamela/whole-book-source.js';
import { loadSources } from '../../src/sources/sources-loader.js';
import { BookCopyService } from '../../src/books/book-copy.service.js';
import { FakePdfRenderer } from './fake-pdf.renderer.js';
import { FakeShamelaCatalog } from './fake-shamela.catalog.js';
import { FakeShamelaGateway } from './fake-shamela.gateway.js';
import { FakeWholeBookSource } from './fake-whole-book.source.js';

export interface TestApp {
  app: NestExpressApplication;
  shamela: FakeShamelaGateway;
  catalog: FakeShamelaCatalog;
  wholeBooks: FakeWholeBookSource;
  /** Settles when background book copies have finished. */
  copiesFinished(): Promise<void>;
  pdf: FakePdfRenderer;
  close(): Promise<void>;
}

export interface TestAppOptions {
  /** Load the small Quran and hadith files in test/fixtures/sources. */
  sources?: boolean;
}

export const SOURCE_FIXTURES = join(import.meta.dirname, '..', 'fixtures', 'sources');

/**
 * The real application on an in-process PostgreSQL (PGlite) with the real
 * migrations, and fakes only at the edges: Shamela and Chromium.
 */
export async function createTestApp(options: TestAppOptions = {}): Promise<TestApp> {
  const client = new PGlite({ extensions: { pg_trgm } });
  const db = drizzle({ client });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  // PGlite speaks the same SQL as node-postgres; the app only sees the shared query API.
  if (options.sources) await loadSources(db as unknown as Database, SOURCE_FIXTURES);
  const shamela = new FakeShamelaGateway();
  const catalog = new FakeShamelaCatalog();
  const wholeBooks = new FakeWholeBookSource(shamela);
  const pdf = new FakePdfRenderer();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(getDrizzleToken())
    .useValue(db)
    .overrideProvider(ShamelaGateway)
    .useValue(shamela)
    .overrideProvider(ShamelaCatalog)
    .useValue(catalog)
    .overrideProvider(WholeBookSource)
    .useValue(wholeBooks)
    .overrideProvider(PdfRenderer)
    .useValue(pdf)
    .overrideProvider(PasswordHasher)
    .useValue(new PasswordHasher({ logN: 10 }))
    .overrideProvider(ThrottlerGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
  configureApp(app);
  await app.init();
  return {
    app,
    shamela,
    catalog,
    wholeBooks,
    copiesFinished: () => app.get(BookCopyService).whenIdle(),
    pdf,
    close: async () => {
      await app.close();
      await client.close();
    },
  };
}

let userCounter = 0;

/** A supertest agent that keeps the session cookie of a freshly registered user. */
export async function signedInAgent(app: NestExpressApplication, displayName = 'Talib') {
  const agent = request.agent(app.getHttpServer());
  userCounter += 1;
  const email = `student${userCounter}-${Date.now()}@example.com`;
  const response = await agent
    .post('/api/auth/register')
    .send({ email, password: 'correct horse battery', displayName })
    .expect(201);
  return { agent, user: response.body as { id: string; email: string; displayName: string } };
}
