import { Injectable, Logger } from '@nestjs/common';
import type { BackupCounts, BackupFile, BackupPreviewDto, BackupRestoreResultDto } from '@matn/contracts';
import { BookPagesService } from '../books/book-pages.service.js';
import { BooksRepository } from '../books/books.repository.js';
import { BookImportService } from '../imports/book-import.service.js';
import { BackupExportRepository } from './backup-export.repository.js';
import { BackupRestoreRepository } from './backup-restore.repository.js';

/**
 * A student's backup: everything they made, as one file, and putting it back.
 * Restoring only adds what the account is missing, and never changes or
 * deletes anything in it.
 */
@Injectable()
export class BackupService {
  private readonly logger = new Logger(BackupService.name);

  constructor(
    private readonly exporter: BackupExportRepository,
    private readonly restorer: BackupRestoreRepository,
    private readonly imports: BookImportService,
    private readonly books: BooksRepository,
    private readonly pages: BookPagesService,
  ) {}

  export(userId: string, now = new Date()): Promise<BackupFile> {
    return this.exporter.read(userId, now);
  }

  async preview(userId: string, file: BackupFile): Promise<BackupPreviewDto> {
    return { exportedAt: file.exportedAt, inFile: countFile(file), alreadyHere: await this.restorer.countExisting(userId, file) };
  }

  async restore(userId: string, file: BackupFile): Promise<BackupRestoreResultDto> {
    const shamelaBooks = await this.fetchShamelaBooks(file);
    await this.fetchMarkedPages(file, shamelaBooks);
    return this.restorer.restore(userId, file, shamelaBooks);
  }

  /**
   * The Shamela books the file names, brought from Shamela itself rather than
   * from the file, so that a file cannot change what everyone reads. A book
   * Shamela cannot send now is left out, with the marks on it.
   */
  private async fetchShamelaBooks(file: BackupFile): Promise<Map<string, string>> {
    const ids = new Map<string, string>();
    for (const book of file.books) {
      if (book.source !== 'shamela' || book.shamelaBookId === null) continue;
      try {
        ids.set(book.id, await this.imports.ensureShamelaBook(book.shamelaBookId));
      } catch (error) {
        this.logger.warn('A Shamela book in a backup could not be fetched', { shamelaBookId: book.shamelaBookId, error: String(error) });
      }
    }
    return ids;
  }

  /** The Shamela pages that marks sit on, fetched if this server has not stored them yet. */
  private async fetchMarkedPages(file: BackupFile, shamelaBooks: ReadonlyMap<string, string>): Promise<void> {
    const wanted = new Map<string, Set<number>>();
    for (const annotation of file.annotations) {
      const bookId = shamelaBooks.get(annotation.bookId);
      if (bookId) wanted.set(bookId, (wanted.get(bookId) ?? new Set()).add(annotation.pageIndex));
    }
    for (const [bookId, pageIndexes] of wanted) {
      const book = await this.books.findById(bookId);
      if (!book) continue;
      for (const pageIndex of pageIndexes) {
        try {
          await this.pages.getPage(book, pageIndex);
        } catch (error) {
          // The marks on it are counted as skipped by the restore.
          this.logger.warn('A page a backup marks could not be fetched', { bookId, pageIndex, error: String(error) });
        }
      }
    }
  }
}

function countFile(file: BackupFile): BackupCounts {
  return {
    folders: file.folders.length,
    books: file.books.filter((book) => book.source !== 'notebook').length,
    notebooks: file.books.filter((book) => book.source === 'notebook').length,
    marks: file.annotations.length,
    tags: file.tags.length,
    cards: file.reviewCards.length,
  };
}
