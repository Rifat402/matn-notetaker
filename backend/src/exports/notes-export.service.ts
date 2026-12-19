import { Injectable } from '@nestjs/common';
import type { ExportQuery, UserDto } from '@matn/contracts';
import { AnnotationTagsRepository } from '../annotations/annotation-tags.repository.js';
import { AnnotationsRepository } from '../annotations/annotations.repository.js';
import { BookAccessService } from '../books/book-access.service.js';
import { TagsService } from '../tags/tags.service.js';
import { groupForExport, type ExportDocument } from './export-model.js';
import { renderNotesDocument } from './notes-document.template.js';
import { PdfRenderer } from './pdf-renderer.js';

@Injectable()
export class NotesExportService {
  constructor(
    private readonly annotations: AnnotationsRepository,
    private readonly annotationTags: AnnotationTagsRepository,
    private readonly access: BookAccessService,
    private readonly tags: TagsService,
    private readonly renderer: PdfRenderer,
  ) {}

  async exportPdf(user: UserDto, query: ExportQuery): Promise<Uint8Array> {
    const document = await this.buildDocument(user, query);
    return this.renderer.render(renderNotesDocument(document));
  }

  private async buildDocument(user: UserDto, query: ExportQuery): Promise<ExportDocument> {
    if (query.bookId) await this.access.requireReadable(query.bookId, user.id);
    if (query.tagId) await this.tags.assertOwned(user.id, [query.tagId]);
    const records = await this.annotations.listForExport(user.id, {
      bookId: query.bookId,
      tagId: query.tagId,
    });
    const tags = await this.annotationTags.findByAnnotationIds(records.map((record) => record.id));
    return {
      ownerName: user.displayName,
      generatedAt: new Date(),
      layout: query.layout,
      filterLabel: this.filterLabel(query, tags),
      books: groupForExport(records, tags),
    };
  }

  private filterLabel(query: ExportQuery, tags: Map<string, { id: string; name: string }[]>) {
    if (!query.tagId) return null;
    const name = [...tags.values()].flat().find((tag) => tag.id === query.tagId)?.name;
    return name ? `الوسم: ${name}` : null;
  }
}
