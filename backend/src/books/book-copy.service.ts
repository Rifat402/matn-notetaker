import { Injectable, Logger, type OnApplicationBootstrap } from '@nestjs/common';
import { WholeBookSource } from '../shamela/whole-book-source.js';
import { BookPagesRepository } from './book-pages.repository.js';
import { BooksRepository } from './books.repository.js';
import { toNewBookPage } from './shamela-page-store.service.js';

/** Pages per request to the library; the reader allows up to 200. */
export const COPY_BATCH_SIZE = 200;

/**
 * Copies books from a local Shamela library into the notebook's own database
 * in the background, one book at a time, so that they stay readable without
 * the library. Copies that a restart interrupted resume at startup; whether a
 * book is complete is derived from its stored pages, never stored.
 */
@Injectable()
export class BookCopyService implements OnApplicationBootstrap {
  private readonly logger = new Logger(BookCopyService.name);
  private readonly scheduled = new Set<string>();
  private queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly source: WholeBookSource,
    private readonly books: BooksRepository,
    private readonly pages: BookPagesRepository,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.source.enabled) return;
    // Not awaited: startup must not wait for, or fail because of, the library.
    void this.resumeIncompleteCopies();
  }

  /** Queues a book for copying; does nothing when the source cannot copy or it is already queued. */
  schedule(bookId: string, shamelaBookId: number): void {
    if (!this.source.enabled || this.scheduled.has(bookId)) return;
    this.scheduled.add(bookId);
    this.queue = this.queue
      .then(() => this.copyIfIncomplete(bookId, shamelaBookId))
      .catch((error: unknown) => this.logger.warn('Copying a book stopped; it resumes on the next start', { bookId, error: String(error) }))
      .finally(() => this.scheduled.delete(bookId));
  }

  /** Settles once every queued copy has finished; for tests and graceful shutdown. */
  whenIdle(): Promise<void> {
    return this.queue;
  }

  private async resumeIncompleteCopies(): Promise<void> {
    try {
      const incomplete = await this.books.findIncompleteShamelaBooks();
      if (incomplete.length > 0) this.logger.log(`Resuming the copy of ${incomplete.length} book(s) from the Shamela library`);
      for (const book of incomplete) this.schedule(book.id, book.shamelaBookId);
    } catch (error) {
      this.logger.warn('Could not look for books to copy', { error: String(error) });
    }
  }

  private async copyIfIncomplete(bookId: string, shamelaBookId: number): Promise<void> {
    if (!(await this.books.isIncomplete(bookId))) return;
    const copied = await this.copyAllPages(bookId, shamelaBookId);
    this.logger.log(`Copied ${copied} pages of Shamela book ${shamelaBookId}`);
  }

  private async copyAllPages(bookId: string, shamelaBookId: number): Promise<number> {
    let copied = 0;
    for (let from = 1; ; from += COPY_BATCH_SIZE) {
      const batch = await this.source.fetchPages(shamelaBookId, from, COPY_BATCH_SIZE);
      await this.pages.insertManyIfMissing(batch.map((page) => toNewBookPage(bookId, page)));
      copied += batch.length;
      const last = batch.at(-1);
      if (!last || last.pageIndex >= last.pageCount) return copied;
    }
  }
}
