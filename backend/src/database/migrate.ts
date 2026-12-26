import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { loadSources } from '../sources/sources-loader.js';
import { MIGRATIONS_FOLDER } from './migrations-folder.js';

/**
 * Release step: applies pending migrations and loads the Quran and hadith
 * texts when they are missing or out of date, then exits. The container runs it
 * before starting the API so the schema is current before the first request.
 */
async function runMigrations(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required to run migrations');
  const db = drizzle({ connection: { connectionString, max: 1 } });
  try {
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    console.log(JSON.stringify({ level: 'log', message: 'Migrations applied' }));
    await loadSources(db, undefined, (message) => console.log(JSON.stringify({ level: 'log', message })));
  } finally {
    await db.$client.end();
  }
}

await runMigrations();
