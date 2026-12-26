import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { eq } from 'drizzle-orm';
import { PACKAGE_ROOT } from '../common/package-root.js';
import type { Database } from '../database/database.js';
import { hadiths, quranAyat, sourceDatasets } from '../database/schema.js';
import { isHadithCollection, parseHadithLines, parseManifest, parseTanzil } from './source-files.js';

/** The Quran and hadith files shipped with the backend. */
export const SOURCES_FOLDER = join(PACKAGE_ROOT, 'data', 'sources');

/**
 * Bumped when the way files are read into rows changes, so databases loaded
 * by an older server reload even though the files are the same.
 */
const READER_VERSION = 2;

/** Rows per INSERT: well under PostgreSQL's limit of 65,535 bound parameters. */
const BATCH_SIZE = 1000;

/** The database itself or a transaction on it. */
type Executor = Pick<Database, 'insert' | 'delete'>;

/**
 * Release step after the migrations: loads each source dataset whose version
 * in the manifest differs from the one in the database, replacing it in one
 * transaction, so a server only does the work when the data has changed.
 */
export async function loadSources(
  db: Database,
  folder = SOURCES_FOLDER,
  log: (message: string) => void = () => undefined,
): Promise<void> {
  const manifest = parseManifest(await readFile(join(folder, 'manifest.json'), 'utf8'));
  const loaded = new Map(
    (await db.select().from(sourceDatasets)).map((dataset) => [dataset.name, dataset.version]),
  );
  for (const [name, dataset] of Object.entries(manifest.datasets)) {
    const version = `${dataset.version}+r${READER_VERSION}`;
    if (loaded.get(name) === version) continue;
    const content = await readText(join(folder, dataset.file));
    const count = await db.transaction(async (tx) => {
      const rows = await replaceDataset(tx, name, content);
      await tx
        .insert(sourceDatasets)
        .values({ name, version })
        .onConflictDoUpdate({ target: sourceDatasets.name, set: { version, loadedAt: new Date() } });
      return rows;
    });
    log(`Loaded ${name} (${version}): ${count} entries`);
  }
}

async function replaceDataset(tx: Executor, name: string, content: string): Promise<number> {
  if (name === 'quran') {
    const rows = parseTanzil(content);
    await tx.delete(quranAyat);
    for (const batch of batches(rows)) await tx.insert(quranAyat).values(batch);
    return rows.length;
  }
  if (isHadithCollection(name)) {
    const rows = parseHadithLines(content).map((row) => ({ ...row, collection: name }));
    await tx.delete(hadiths).where(eq(hadiths.collection, name));
    for (const batch of batches(rows)) await tx.insert(hadiths).values(batch);
    return rows.length;
  }
  throw new Error(`Unknown source dataset "${name}" in the manifest`);
}

async function readText(path: string): Promise<string> {
  const bytes = await readFile(path);
  return (path.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8');
}

function* batches<T>(rows: readonly T[]): Generator<T[]> {
  for (let start = 0; start < rows.length; start += BATCH_SIZE) yield rows.slice(start, start + BATCH_SIZE);
}
