import type { AnnotationDto, AnnotationIndexItemDto, BookDto, BookPageDto, ShelfEntryDto, UserDto } from '@matn/contracts';

export const user: UserDto = { id: 'user-1', email: 'talib@example.com', displayName: 'Talib' };

export const book: BookDto = {
  id: '11111111-1111-4111-8111-111111111111',
  title: 'متن الآجرومية',
  authorName: 'ابن آجروم',
  publisher: null,
  source: 'shamela',
  shamelaBookId: 11430,
  pageCount: 3,
};

export const shelfEntry: ShelfEntryDto = { id: 'e0000000-0000-4000-8000-000000000001', book, folderId: null, lastPageIndex: 2, lastReadAt: null, annotationCount: 4, addedAt: '2026-01-01T00:00:00Z' };

export const page = (pageIndex = 1, body = 'الكلام هو اللفظ المركب المفيد بالوضع'): BookPageDto => ({
  bookId: book.id,
  pageIndex,
  volume: '1',
  printedPage: pageIndex + 4,
  body,
  footnotes: null,
});

export const annotation = (overrides: Partial<AnnotationDto> = {}): AnnotationDto => ({
  id: 'ann-1',
  bookId: book.id,
  pageIndex: 1,
  kind: 'highlight',
  color: 'yellow',
  startOffset: 0,
  endOffset: 5,
  body: null,
  inkPath: null,
  tags: [],
  inReview: false,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

export const indexItem = (overrides: Partial<AnnotationIndexItemDto> = {}): AnnotationIndexItemDto => ({
  ...annotation(),
  quote: 'الكلام',
  bookTitle: book.title,
  volume: '1',
  printedPage: 5,
  ...overrides,
});
