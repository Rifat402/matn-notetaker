import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import type { Database } from '../database/database.js';
import { MIGRATIONS_FOLDER } from '../database/migrations-folder.js';
import { quranAyat } from '../database/schema.js';
import { loadSources } from './sources-loader.js';

describe('loadSources', () => {
  let client: PGlite;
  let db: Database;
  let folder: string;

  beforeAll(async () => {
    client = new PGlite({ extensions: { pg_trgm } });
    const pglite = drizzle({ client });
    await migrate(pglite, { migrationsFolder: MIGRATIONS_FOLDER });
    db = pglite as unknown as Database;
    folder = await mkdtemp(join(tmpdir(), 'sources-'));
  });
  afterAll(async () => {
    await client.close();
    await rm(folder, { recursive: true });
  });

  async function writeQuran(version: string, lines: string) {
    await writeFile(join(folder, 'quran.txt'), lines);
    await writeFile(join(folder, 'manifest.json'), JSON.stringify({ datasets: { quran: { file: 'quran.txt', version } } }));
  }

  it('loads a dataset once, and replaces it when its version changes', async () => {
    const log = vi.fn();
    await writeQuran('1', '1|1|أ\n1|2|ب\n');
    await loadSources(db, folder, log);
    expect(await db.select().from(quranAyat)).toHaveLength(2);
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/^Loaded quran \(1\+r\d+\): 2 entries$/));

    await writeQuran('1', '1|1|changed\n');
    await loadSources(db, folder, log);
    expect(await db.select().from(quranAyat)).toHaveLength(2);
    expect(log).toHaveBeenCalledTimes(1);

    await loadSources(db, folder, log);
    await writeQuran('2', '1|1|ج\n');
    await loadSources(db, folder, log);
    expect(await db.select().from(quranAyat)).toEqual([{ surah: 1, ayah: 1, text: 'ج' }]);
  });
});
