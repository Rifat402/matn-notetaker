import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { BookDto } from '@matn/contracts';
import { ShamelaGateway } from '../shamela/shamela.gateway.js';
import { BookPagesRepository } from './book-pages.repository.js';
import { BookPagesService } from './book-pages.service.js';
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
  let service: BookPagesService;

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        BookPagesService,
        { provide: BookPagesRepository, useValue: pages },
        { provide: ShamelaGateway, useValue: shamela },
        { provide: ShamelaPageStore, useValue: store },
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
});
