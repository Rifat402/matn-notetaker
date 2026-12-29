import { Module } from '@nestjs/common';
import { AnnotationsModule } from '../annotations/annotations.module.js';
import { BooksModule } from '../books/books.module.js';
import { NotebooksModule } from '../notebooks/notebooks.module.js';
import { TagsModule } from '../tags/tags.module.js';
import { ChromiumPdfRenderer } from './chromium-pdf.renderer.js';
import { ExportsController } from './exports.controller.js';
import { NotebookExportService } from './notebook-export.service.js';
import { NotesExportService } from './notes-export.service.js';
import { PdfRenderer } from './pdf-renderer.js';

@Module({
  imports: [AnnotationsModule, BooksModule, NotebooksModule, TagsModule],
  controllers: [ExportsController],
  providers: [NotesExportService, NotebookExportService, { provide: PdfRenderer, useClass: ChromiumPdfRenderer }],
})
export class ExportsModule {}
