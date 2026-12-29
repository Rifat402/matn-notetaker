import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { BookDto } from '@matn/contracts';
import { ShamelaGateway } from '../shamela/shamela.gateway.js';
import { BookPagesRepository } from './book-pages.repository.js';
import { BookPagesService } from './book-pages.service.js';
import { BooksRepository } from './books.repository.js';
import { ShamelaPageStore } from './shamela-page-store.service.js';

const shamelaBook: BookDto = {
  id: 'book-1',
  title: 't',
  authorName: null,
  publisher: null,
  source: 'shamela',
  shamelaBookId: 77,
  pageCount: 10,
};
const storedPage = { id: 'p', bookId: 'book-1', pageIndex: 2, volume: null, printedPage: null, body: 'x', footnotes: null };

describe('BookPagesService', () => {
  const pages = { find: vi.fn(), insertIfMissing: vi.fn() };
  const shamela = { fetchPage: vi.fn() };
  const store = { save: vi.fn() };
  const books = { findExcerptSource: vi.fn(), findById: vi.fn() };
  let service: BookPagesService;

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        BookPagesService,
        { provide: BookPagesRepository, useValue: pages },
        { provide: ShamelaGateway, useValue: shamela },
        { provide: ShamelaPageStore, useValue: store },
        { provide: BooksRepository, useValue: books },
      ],
    }).compile();
    service = moduleRef.get(BookPagesService);
  });

  it('serves a stored page without calling Shamela', async () => {
    pages.find.mockResolvedValue(storedPage);
    await expect(service.getPage(shamelaBook, 2)).resolves.toBe(storedPage);
    expect(shamela.fetchPage).not.toHaveBeenCalled();
  });

  it('fetches, stores, then serves a page read for the first time', async () => {
    const fetched = { pageIndex: 2 };
    pages.find.mockResolvedValueOnce(null).mockResolvedValueOnce(storedPage);
    shamela.fetchPage.mockResolvedValue(fetched);
    await expect(service.getPage(shamelaBook, 2)).resolves.toBe(storedPage);
    expect(shamela.fetchPage).toHaveBeenCalledWith(77, 2);
    expect(store.save).toHaveBeenCalledWith('book-1', fetched);
  });

  it('answers 404 past the last page without touching storage', async () => {
    await expect(service.getPage(shamelaBook, 11)).rejects.toThrow(NotFoundException);
    expect(pages.find).not.toHaveBeenCalled();
  });

  it('answers 404 for a missing page of a hand-entered book', async () => {
    pages.find.mockResolvedValue(null);
    const manual = { ...shamelaBook, source: 'manual' as const, shamelaBookId: null };
    await expect(service.getPage(manual, 3)).rejects.toThrow(NotFoundException);
    expect(shamela.fetchPage).not.toHaveBeenCalled();
  });

  it('copies a page of a book made from pages from the matching page of its source', async () => {
    const excerpt = { ...shamelaBook, id: 'excerpt', source: 'manual' as const, shamelaBookId: null, pageCount: 3 };
    const copied = { ...storedPage, id: 'c', bookId: 'excerpt', pageIndex: 2 };
    pages.find.mockImplementation(async (bookId: string, pageIndex: number) => {
      if (bookId === 'book-1' && pageIndex === 6) return { ...storedPage, pageIndex: 6 };
      return pages.insertIfMissing.mock.calls.length > 0 ? copied : null;
    });
    books.findExcerptSource.mockResolvedValue({ sourceBookId: 'book-1', firstPage: 5, pageCount: 3 });
    books.findById.mockResolvedValue(shamelaBook);
    await expect(service.getPage(excerpt, 2)).resolves.toBe(copied);
    const { id: _id, ...sourcePage } = storedPage;
    expect(pages.insertIfMissing).toHaveBeenCalledWith({ ...sourcePage, bookId: 'excerpt', pageIndex: 2 });
  });
});
