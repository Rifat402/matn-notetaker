import { BadRequestException, Injectable } from '@nestjs/common';
import {
  parseShamelaReference,
  splitManualPages,
  type BookDto,
  type CreateExcerptInput,
  type ImportManualBookInput,
} from '@matn/contracts';
import { AuthorsRepository } from '../books/authors.repository.js';
import { BookAccessService } from '../books/book-access.service.js';
import { BookCopyService } from '../books/book-copy.service.js';
import { BooksRepository } from '../books/books.repository.js';
import { ShamelaPageStore } from '../books/shamela-page-store.service.js';
import type { ShamelaPage } from '../shamela/shamela-page.js';
import { ShamelaGateway } from '../shamela/shamela.gateway.js';
import { ShelfService } from '../shelf/shelf.service.js';

const FIRST_PAGE = 1;

/** Brings a book into the library and puts it on the importing student's shelf. */
@Injectable()
export class BookImportService {
  constructor(
    private readonly books: BooksRepository,
    private readonly authors: AuthorsRepository,
    private readonly shamela: ShamelaGateway,
    private readonly shamelaPageStore: ShamelaPageStore,
    private readonly access: BookAccessService,
    private readonly shelf: ShelfService,
    private readonly copier: BookCopyService,
  ) {}

  /** `folderId`: where on the shelf the book goes (null: the top); left out, anywhere it already is. */
  async importFromShamela(userId: string, reference: string, folderId?: string | null): Promise<BookDto> {
    const shamelaBookId = parseShamelaReference(reference);
    if (shamelaBookId === null) throw new BadRequestException('Not a Shamela book reference');
    return this.shelve(userId, await this.ensureShamelaBook(shamelaBookId), folderId);
  }

  /**
   * The id of the Shamela book here, fetched from Shamela the first time it is
   * asked for; on no one's shelf. Its details always come from Shamela itself.
   */
  async ensureShamelaBook(shamelaBookId: number): Promise<string> {
    const existing = await this.books.findByShamelaId(shamelaBookId);
    const bookId = existing?.id ?? (await this.createShamelaBook(shamelaBookId));
    // From a local library the rest of the book is copied in the background.
    this.copier.schedule(bookId, shamelaBookId);
    return bookId;
  }

  async importManual(userId: string, input: ImportManualBookInput): Promise<BookDto> {
    const pages = splitManualPages(input.text);
    if (pages.length === 0) throw new BadRequestException('The text has no pages');
    const bookId = await this.books.createManualBook({
      ownerId: userId,
      title: input.title,
      authorName: input.authorName ?? null,
      pages,
    });
    return this.shelve(userId, bookId, input.folderId);
  }

  /** Makes the student a book of their own from a run of a book they can read. */
  async createExcerpt(userId: string, input: CreateExcerptInput): Promise<BookDto> {
    const source = await this.access.requireReadable(input.sourceBookId, userId);
    if (source.source === 'notebook') throw new BadRequestException('A notebook has no pages to make a book from');
    if (input.lastPage > source.pageCount) {
      throw new BadRequestException(`That book has only ${source.pageCount} pages`);
    }
    const bookId = await this.books.createExcerpt({
      ownerId: userId,
      sourceBookId: source.id,
      title: input.title,
      firstPage: input.firstPage,
      lastPage: input.lastPage,
    });
    return this.shelve(userId, bookId, input.folderId);
  }

  private async createShamelaBook(shamelaBookId: number): Promise<string> {
    const firstPage = await this.shamela.fetchPage(shamelaBookId, FIRST_PAGE);
    const bookId = await this.books.upsertShamelaBook({
      shamelaBookId,
      title: firstPage.title,
      authorId: await this.resolveAuthorId(firstPage),
      publisher: firstPage.publisher,
      pageCount: firstPage.pageCount,
    });
    await this.shamelaPageStore.save(bookId, firstPage);
    return bookId;
  }

  private resolveAuthorId({ author }: ShamelaPage): Promise<string | null> {
    if (!author) return Promise.resolve(null);
    return author.shamelaAuthorId === null
      ? this.authors.upsertNamedAuthor(author.name)
      : this.authors.upsertShamelaAuthor(author.shamelaAuthorId, author.name);
  }

  private async shelve(userId: string, bookId: string, folderId: string | null | undefined): Promise<BookDto> {
    if (folderId === undefined) await this.shelf.add(userId, bookId);
    else await this.shelf.place(userId, bookId, folderId);
    return this.access.requireReadable(bookId, userId);
  }
}
