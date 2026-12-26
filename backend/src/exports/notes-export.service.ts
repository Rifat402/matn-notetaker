import { Injectable } from '@nestjs/common';
import type { ExportQuery, UserDto } from '@matn/contracts';
import { AnnotationTagsRepository } from '../annotations/annotation-tags.repository.js';
import { AnnotationsRepository } from '../annotations/annotations.repository.js';
import { BookAccessService } from '../books/book-access.service.js';
import { BookPagesService } from '../books/book-pages.service.js';
import { TagsService } from '../tags/tags.service.js';
import { groupForExport, type ExportDocument } from './export-model.js';
import { renderNotesDocument } from './notes-document.template.js';
import { PdfRenderer, type LayoutBox } from './pdf-renderer.js';

@Injectable()
export class NotesExportService {
  constructor(
    private readonly annotations: AnnotationsRepository,
    private readonly annotationTags: AnnotationTagsRepository,
    private readonly access: BookAccessService,
    private readonly pages: BookPagesService,
    private readonly tags: TagsService,
    private readonly renderer: PdfRenderer,
  ) {}

  async exportPdf(user: UserDto, query: ExportQuery): Promise<Uint8Array> {
    const document = await this.buildDocument(user, query);
    return this.renderer.render(renderNotesDocument(document, { measurements: await this.measureNotes(document) }));
  }

  /**
   * Placing margin notes needs to know where each passage starts and how tall
   * each note is, which only the layout engine can tell: a draft is laid out first.
   */
  private async measureNotes(document: ExportDocument): Promise<Map<string, LayoutBox> | undefined> {
    const hasNotes = document.books.some((book) =>
      book.pages.some((page) => page.annotations.some((annotation) => annotation.body && annotation.kind !== 'ink')),
    );
    if (document.layout !== 'pages' || !hasNotes) return undefined;
    return this.renderer.measure(renderNotesDocument(document, { measuring: true }));
  }

  private async buildDocument(user: UserDto, query: ExportQuery): Promise<ExportDocument> {
    const book = query.bookId ? await this.access.requireReadable(query.bookId, user.id) : null;
    if (query.tagId) await this.tags.assertOwned(user.id, [query.tagId]);
    // Loaded first: a Shamela page not read yet is fetched here, and a page past the end is a 404.
    const page = book && query.pageIndex !== undefined ? await this.pages.getPage(book, query.pageIndex) : null;
    const records = await this.annotations.listForExport(user.id, {
      bookId: query.bookId,
      pageIndex: query.pageIndex,
      tagId: query.tagId,
    });
    const tags = await this.annotationTags.findByAnnotationIds(records.map((record) => record.id));
    const books = groupForExport(records, tags);
    // One page asked for: print it even when it carries no marks.
    if (book && page && books.length === 0) {
      const { pageIndex, volume, printedPage, body } = page;
      books.push({
        id: book.id,
        title: book.title,
        authorName: book.authorName,
        pages: [{ pageIndex, volume, printedPage, body, annotations: [] }],
      });
    }
    return {
      ownerName: user.displayName,
      generatedAt: new Date(),
      layout: query.layout,
      filterLabel: this.filterLabel(query, tags),
      books,
    };
  }

  private filterLabel(query: ExportQuery, tags: Map<string, { id: string; name: string }[]>) {
    if (!query.tagId) return null;
    const name = [...tags.values()].flat().find((tag) => tag.id === query.tagId)?.name;
    return name ? `الوسم: ${name}` : null;
  }
}
