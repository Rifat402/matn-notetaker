import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuthorsRepository } from '../books/authors.repository.js';
import { BookAccessService } from '../books/book-access.service.js';
import { BookCopyService } from '../books/book-copy.service.js';
import { BooksRepository } from '../books/books.repository.js';
import { ShamelaPageStore } from '../books/shamela-page-store.service.js';
import { ShamelaGateway } from '../shamela/shamela.gateway.js';
import { ShelfService } from '../shelf/shelf.service.js';
import { BookImportService } from './book-import.service.js';

describe('BookImportService', () => {
  const books = { findByShamelaId: vi.fn(), upsertShamelaBook: vi.fn(), createManualBook: vi.fn() };
  const authors = { upsertShamelaAuthor: vi.fn(), upsertNamedAuthor: vi.fn() };
  const shamela = { fetchPage: vi.fn() };
  const store = { save: vi.fn() };
  const access = { requireReadable: vi.fn() };
  const shelf = { add: vi.fn() };
  const copier = { schedule: vi.fn() };
  let service: BookImportService;

  beforeEach(async () => {
    vi.resetAllMocks();
    access.requireReadable.mockImplementation(async (id: string) => ({ id }));
    const moduleRef = await Test.createTestingModule({
      providers: [
        BookImportService,
        { provide: BooksRepository, useValue: books },
        { provide: AuthorsRepository, useValue: authors },
        { provide: ShamelaGateway, useValue: shamela },
        { provide: ShamelaPageStore, useValue: store },
        { provide: BookAccessService, useValue: access },
        { provide: ShelfService, useValue: shelf },
        { provide: BookCopyService, useValue: copier },
      ],
    }).compile();
    service = moduleRef.get(BookImportService);
  });

  it('shelves a book that is already in the library without fetching it', async () => {
    books.findByShamelaId.mockResolvedValue({ id: 'existing' });
    await expect(service.importFromShamela('u', 'https://shamela.ws/book/12')).resolves.toEqual({ id: 'existing' });
    expect(shamela.fetchPage).not.toHaveBeenCalled();
    expect(shelf.add).toHaveBeenCalledWith('u', 'existing');
    expect(copier.schedule).toHaveBeenCalledWith('existing', 12);
  });

  it('creates a new book from its first page, with its Shamela author', async () => {
    const firstPage = {
      title: 'Title',
      author: { name: 'Author', shamelaAuthorId: 5 },
      publisher: 'Pub',
      pageCount: 40,
    };
    books.findByShamelaId.mockResolvedValue(null);
    shamela.fetchPage.mockResolvedValue(firstPage);
    authors.upsertShamelaAuthor.mockResolvedValue('author-1');
    books.upsertShamelaBook.mockResolvedValue('new-book');
    await service.importFromShamela('u', '12');
    expect(shamela.fetchPage).toHaveBeenCalledWith(12, 1);
    expect(books.upsertShamelaBook).toHaveBeenCalledWith({
      shamelaBookId: 12,
      title: 'Title',
      authorId: 'author-1',
      publisher: 'Pub',
      pageCount: 40,
    });
    expect(store.save).toHaveBeenCalledWith('new-book', firstPage);
    expect(copier.schedule).toHaveBeenCalledWith('new-book', 12);
  });

  it('splits pasted text into pages', async () => {
    books.createManualBook.mockResolvedValue('manual');
    await service.importManual('u', { title: 'T', text: 'one\n---\ntwo' });
    expect(books.createManualBook).toHaveBeenCalledWith({ ownerId: 'u', title: 'T', authorName: null, pages: ['one', 'two'] });
    expect(copier.schedule).not.toHaveBeenCalled();
  });

  it('refuses text with no pages', async () => {
    await expect(service.importManual('u', { title: 'T', text: '\n---\n' })).rejects.toThrow(BadRequestException);
  });
});
