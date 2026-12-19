import type { ShamelaPage } from '../shamela/shamela-page.js';
import type { WholeBookSource } from '../shamela/whole-book-source.js';
import type { BookPagesRepository } from './book-pages.repository.js';
import type { BooksRepository } from './books.repository.js';
import { BookCopyService, COPY_BATCH_SIZE } from './book-copy.service.js';

const pageOf = (pageIndex: number, pageCount: number): ShamelaPage => ({
  shamelaBookId: 7,
  pageIndex,
  title: 'T',
  author: null,
  publisher: null,
  pageCount,
  volume: null,
  printedPage: pageIndex,
  body: `page ${pageIndex}`,
  footnotes: null,
  toc: [],
});

/** A library holding one book of `pageCount` pages. */
function libraryOf(pageCount: number) {
  return vi.fn(async (_id: number, from: number, count: number) =>
    Array.from({ length: Math.max(0, Math.min(count, pageCount - from + 1)) }, (_, i) => pageOf(from + i, pageCount)),
  );
}

describe('BookCopyService', () => {
  const books = { isIncomplete: vi.fn(), findIncompleteShamelaBooks: vi.fn() };
  const pages = { insertManyIfMissing: vi.fn() };

  function serviceFor(fetchPages: ReturnType<typeof libraryOf>, enabled = true) {
    const source = { enabled, fetchPages } as unknown as WholeBookSource;
    return new BookCopyService(source, books as unknown as BooksRepository, pages as unknown as BookPagesRepository);
  }

  beforeEach(() => {
    vi.resetAllMocks();
    books.isIncomplete.mockResolvedValue(true);
    books.findIncompleteShamelaBooks.mockResolvedValue([]);
  });

  it('copies every page of a book in batches', async () => {
    const fetchPages = libraryOf(COPY_BATCH_SIZE + 5);
    const service = serviceFor(fetchPages);
    service.schedule('book-1', 7);
    await service.whenIdle();
    expect(fetchPages.mock.calls).toEqual([
      [7, 1, COPY_BATCH_SIZE],
      [7, COPY_BATCH_SIZE + 1, COPY_BATCH_SIZE],
    ]);
    const stored = pages.insertManyIfMissing.mock.calls.flatMap(([rows]) => rows as Array<{ bookId: string; pageIndex: number }>);
    expect(stored).toHaveLength(COPY_BATCH_SIZE + 5);
    expect(stored[0]).toMatchObject({ bookId: 'book-1', pageIndex: 1, body: 'page 1' });
  });

  it('skips a book that is already complete', async () => {
    books.isIncomplete.mockResolvedValue(false);
    const fetchPages = libraryOf(3);
    const service = serviceFor(fetchPages);
    service.schedule('book-1', 7);
    await service.whenIdle();
    expect(fetchPages).not.toHaveBeenCalled();
  });

  it('does nothing when the source cannot copy whole books', async () => {
    const fetchPages = libraryOf(3);
    const service = serviceFor(fetchPages, false);
    service.schedule('book-1', 7);
    service.onApplicationBootstrap();
    await service.whenIdle();
    expect(fetchPages).not.toHaveBeenCalled();
    expect(books.findIncompleteShamelaBooks).not.toHaveBeenCalled();
  });

  it('queues a book once even when scheduled twice', async () => {
    const fetchPages = libraryOf(3);
    const service = serviceFor(fetchPages);
    service.schedule('book-1', 7);
    service.schedule('book-1', 7);
    await service.whenIdle();
    expect(fetchPages).toHaveBeenCalledTimes(1);
  });

  it('survives a failed copy and keeps serving the queue', async () => {
    const fetchPages = libraryOf(3);
    fetchPages.mockRejectedValueOnce(new Error('reader down'));
    const service = serviceFor(fetchPages);
    service.schedule('book-1', 7);
    service.schedule('book-2', 8);
    await service.whenIdle();
    expect(fetchPages).toHaveBeenCalledTimes(2);
    expect(pages.insertManyIfMissing).toHaveBeenCalledTimes(1);
  });

  it('resumes unfinished copies at startup', async () => {
    books.findIncompleteShamelaBooks.mockResolvedValue([{ id: 'book-9', shamelaBookId: 9 }]);
    const fetchPages = libraryOf(2);
    const service = serviceFor(fetchPages);
    service.onApplicationBootstrap();
    await vi.waitFor(() => expect(fetchPages).toHaveBeenCalledWith(9, 1, COPY_BATCH_SIZE));
    await service.whenIdle();
  });
});
