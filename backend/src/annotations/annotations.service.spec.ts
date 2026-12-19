import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { BookAccessService } from '../books/book-access.service.js';
import { BookPagesService } from '../books/book-pages.service.js';
import { TagsService } from '../tags/tags.service.js';
import { AnnotationTagsRepository } from './annotation-tags.repository.js';
import { AnnotationsRepository } from './annotations.repository.js';
import { AnnotationsService } from './annotations.service.js';

const page = { id: 'page-1', bookId: 'b', pageIndex: 1, volume: null, printedPage: null, body: '0123456789', footnotes: null };
const record = {
  id: 'a1',
  bookId: 'b',
  pageIndex: 1,
  kind: 'note' as const,
  color: 'blue' as const,
  startOffset: 0,
  endOffset: 3,
  body: 'x',
  inkPath: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
};

describe('AnnotationsService', () => {
  const annotations = { insert: vi.fn(), findOne: vi.fn(), update: vi.fn(), delete: vi.fn(), search: vi.fn() };
  const annotationTags = { findByAnnotationIds: vi.fn() };
  const access = { requireReadable: vi.fn() };
  const pages = { getPage: vi.fn() };
  const tags = { assertOwned: vi.fn() };
  let service: AnnotationsService;

  beforeEach(async () => {
    vi.resetAllMocks();
    access.requireReadable.mockResolvedValue({ id: 'b' });
    pages.getPage.mockResolvedValue(page);
    annotationTags.findByAnnotationIds.mockResolvedValue(new Map());
    const moduleRef = await Test.createTestingModule({
      providers: [
        AnnotationsService,
        { provide: AnnotationsRepository, useValue: annotations },
        { provide: AnnotationTagsRepository, useValue: annotationTags },
        { provide: BookAccessService, useValue: access },
        { provide: BookPagesService, useValue: pages },
        { provide: TagsService, useValue: tags },
      ],
    }).compile();
    service = moduleRef.get(AnnotationsService);
  });

  it('stores a ranged note on the page and returns it with its tags', async () => {
    annotations.insert.mockResolvedValue('a1');
    annotations.findOne.mockResolvedValue(record);
    annotationTags.findByAnnotationIds.mockResolvedValue(new Map([['a1', [{ id: 't', name: 'n' }]]]));
    const created = await service.create('u', { bookId: 'b', pageIndex: 1 }, {
      kind: 'note',
      color: 'blue',
      startOffset: 0,
      endOffset: 3,
      body: 'x',
      tagIds: ['t'],
    });
    expect(annotations.insert).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'u', pageId: 'page-1', inkPath: null, tagIds: ['t'] }),
    );
    expect(created).toMatchObject({ id: 'a1', tags: [{ id: 't', name: 'n' }], createdAt: '2026-01-01T00:00:00.000Z' });
  });

  it('stores ink without a text range', async () => {
    annotations.insert.mockResolvedValue('a1');
    annotations.findOne.mockResolvedValue(record);
    await service.create('u', { bookId: 'b', pageIndex: 1 }, { kind: 'ink', color: 'red', inkPath: 'M1 1 L2 2' });
    expect(annotations.insert).toHaveBeenCalledWith(
      expect.objectContaining({ startOffset: null, endOffset: null, inkPath: 'M1 1 L2 2', body: null }),
    );
  });

  it('refuses a range past the end of the page', async () => {
    await expect(
      service.create('u', { bookId: 'b', pageIndex: 1 }, { kind: 'highlight', color: 'yellow', startOffset: 5, endOffset: 11 }),
    ).rejects.toThrow(BadRequestException);
    expect(annotations.insert).not.toHaveBeenCalled();
  });

  it('turns an emptied note body into null', async () => {
    annotations.update.mockResolvedValue(true);
    annotations.findOne.mockResolvedValue(record);
    await service.update('u', 'a1', { body: '' });
    expect(annotations.update).toHaveBeenCalledWith('u', 'a1', { body: null });
  });

  it("answers 404 when updating or deleting someone else's annotation", async () => {
    annotations.update.mockResolvedValue(false);
    annotations.delete.mockResolvedValue(false);
    await expect(service.update('u', 'a1', { color: 'red' })).rejects.toThrow(NotFoundException);
    await expect(service.delete('u', 'a1')).rejects.toThrow(NotFoundException);
  });

  it('returns a cursor only when there is another page', async () => {
    const row = (id: string) => ({ ...record, id, quote: null, bookTitle: 't', volume: null, printedPage: null, cursorTime: '2026-01-01T00:00:00.000000Z' });
    annotations.search.mockResolvedValueOnce([row('a'), row('b'), row('c')]);
    const page1 = await service.search('u', { limit: 2 });
    expect(page1.items.map((item) => item.id)).toEqual(['a', 'b']);
    expect(page1.items[0]).not.toHaveProperty('cursorTime');
    expect(page1.nextCursor).toEqual(expect.any(String));

    annotations.search.mockResolvedValueOnce([row('c')]);
    expect((await service.search('u', { limit: 2, cursor: page1.nextCursor! })).nextCursor).toBeNull();
    expect(annotations.search).toHaveBeenLastCalledWith('u', {}, 2, { createdAt: '2026-01-01T00:00:00.000000Z', id: 'b' });
  });
});
