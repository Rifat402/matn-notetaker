import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AnnotationDto,
  AnnotationIndexItemDto,
  AnnotationIndexQuery,
  CreateAnnotationInput,
  CursorPage,
  UpdateAnnotationInput,
} from '@matn/contracts';
import { BookAccessService } from '../books/book-access.service.js';
import type { BookPageRecord } from '../books/book-pages.repository.js';
import { BookPagesService } from '../books/book-pages.service.js';
import { decodeCursor, encodeCursor } from '../common/cursor.js';
import { TagsService } from '../tags/tags.service.js';
import { AnnotationTagsRepository } from './annotation-tags.repository.js';
import { toAnnotationDto, type AnnotationRecord } from './annotation.mapper.js';
import { AnnotationsRepository } from './annotations.repository.js';

export interface PageLocation {
  bookId: string;
  pageIndex: number;
}

@Injectable()
export class AnnotationsService {
  constructor(
    private readonly annotations: AnnotationsRepository,
    private readonly annotationTags: AnnotationTagsRepository,
    private readonly access: BookAccessService,
    private readonly pages: BookPagesService,
    private readonly tags: TagsService,
  ) {}

  async listForPage(userId: string, location: PageLocation): Promise<AnnotationDto[]> {
    const page = await this.requirePage(userId, location);
    return this.withTags(await this.annotations.listForPage(userId, page.id));
  }

  async create(
    userId: string,
    location: PageLocation,
    input: CreateAnnotationInput,
  ): Promise<AnnotationDto> {
    const page = await this.requirePage(userId, location);
    assertRangeWithinPage(input, page);
    await this.tags.assertOwned(userId, input.tagIds ?? []);
    const id = await this.annotations.insert({
      userId,
      pageId: page.id,
      kind: input.kind,
      color: input.color,
      startOffset: input.kind === 'ink' ? null : input.startOffset,
      endOffset: input.kind === 'ink' ? null : input.endOffset,
      inkPath: input.kind === 'ink' ? input.inkPath : null,
      body: emptyToNull(input.body),
      tagIds: input.tagIds ?? [],
    });
    return this.requireOne(userId, id);
  }

  async update(userId: string, annotationId: string, input: UpdateAnnotationInput) {
    if (input.tagIds) await this.tags.assertOwned(userId, input.tagIds);
    const changes = input.body === undefined ? input : { ...input, body: emptyToNull(input.body) };
    if (!(await this.annotations.update(userId, annotationId, changes))) throw annotationNotFound();
    return this.requireOne(userId, annotationId);
  }

  async delete(userId: string, annotationId: string): Promise<void> {
    if (!(await this.annotations.delete(userId, annotationId))) throw annotationNotFound();
  }

  async search(
    userId: string,
    { cursor, limit, ...filter }: AnnotationIndexQuery,
  ): Promise<CursorPage<AnnotationIndexItemDto>> {
    const rows = await this.annotations.search(userId, filter, limit, cursor ? decodeCursor(cursor) : undefined);
    const page = rows.slice(0, limit);
    const last = page.at(-1);
    return {
      items: (await this.withTags(page)).map(({ cursorTime: _cursorTime, ...item }) => item),
      nextCursor: rows.length > limit && last ? encodeCursor({ createdAt: last.cursorTime, id: last.id }) : null,
    };
  }

  private async requirePage(userId: string, location: PageLocation): Promise<BookPageRecord> {
    const book = await this.access.requireReadable(location.bookId, userId);
    return this.pages.getPage(book, location.pageIndex);
  }

  private async requireOne(userId: string, annotationId: string): Promise<AnnotationDto> {
    const record = await this.annotations.findOne(userId, annotationId);
    if (!record) throw annotationNotFound();
    const [annotation] = await this.withTags([record]);
    return annotation;
  }

  private async withTags<T extends AnnotationRecord>(records: T[]) {
    const tags = await this.annotationTags.findByAnnotationIds(records.map((record) => record.id));
    return records.map((record) => toAnnotationDto(record, tags.get(record.id) ?? []));
  }
}

function assertRangeWithinPage(input: CreateAnnotationInput, page: BookPageRecord): void {
  if (input.kind !== 'ink' && input.endOffset > page.body.length) {
    throw new BadRequestException('The marked passage runs past the end of the page');
  }
}

function emptyToNull(body: string | null | undefined): string | null {
  return body ? body : null;
}

function annotationNotFound(): NotFoundException {
  return new NotFoundException('Annotation not found');
}
