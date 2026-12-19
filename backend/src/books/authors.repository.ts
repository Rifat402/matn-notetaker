import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { authors } from '../database/schema.js';

@Injectable()
export class AuthorsRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  /** The id of the author with this Shamela id, created or renamed as needed. */
  async upsertShamelaAuthor(shamelaAuthorId: number, name: string): Promise<string> {
    const [author] = await this.db
      .insert(authors)
      .values({ shamelaAuthorId, name })
      .onConflictDoUpdate({ target: authors.shamelaAuthorId, set: { name } })
      .returning({ id: authors.id });
    return author.id;
  }

  /** The id of the hand-entered author with this name, created if needed. */
  async upsertNamedAuthor(name: string, db: Database = this.db): Promise<string> {
    const [author] = await db
      .insert(authors)
      .values({ name })
      .onConflictDoUpdate({
        target: authors.name,
        targetWhere: sql`${authors.shamelaAuthorId} IS NULL`,
        set: { name },
      })
      .returning({ id: authors.id });
    return author.id;
  }
}
