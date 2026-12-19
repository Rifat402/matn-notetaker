import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

/**
 * The injected database. Production uses node-postgres; the API tests inject
 * an in-process PGlite database with the same migrations.
 */
export type Database = NodePgDatabase;
