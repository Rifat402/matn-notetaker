import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { asc, eq, sql } from 'drizzle-orm';
import type { Database } from '../database/database.js';
import { tocEntries, type TocEntryRow } from '../database/schema.js';
import type { ShamelaTocNode } from '../shamela/shamela-page.js';

@Injectable()
export class TocRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  listByBook(bookId: string): Promise<TocEntryRow[]> {
    return this.db
      .select()
      .from(tocEntries)
      .where(eq(tocEntries.bookId, bookId))
      .orderBy(asc(tocEntries.pageIndex), asc(tocEntries.title));
  }

  /**
   * Adds the entries Shamela showed beside one page. Each page reveals the
   * branch it sits in, so the stored contents grow as the student reads.
   */
  async mergeTree(bookId: string, nodes: ShamelaTocNode[], parentId: string | null = null) {
    if (nodes.length === 0) return;
    const saved = await this.db
      .insert(tocEntries)
      .values(nodes.map(({ title, pageIndex }) => ({ bookId, parentId, title, pageIndex })))
      .onConflictDoUpdate({
        target: [tocEntries.bookId, tocEntries.pageIndex, tocEntries.title],
        set: { parentId: sql`coalesce(excluded.parent_id, ${tocEntries.parentId})` },
      })
      .returning({ id: tocEntries.id, pageIndex: tocEntries.pageIndex, title: tocEntries.title });
    for (const node of nodes) {
      const row = saved.find((entry) => entry.pageIndex === node.pageIndex && entry.title === node.title);
      if (row) await this.mergeTree(bookId, node.children, row.id);
    }
  }
}
