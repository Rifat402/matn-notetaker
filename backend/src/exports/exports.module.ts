import { Module } from '@nestjs/common';
import { AnnotationsModule } from '../annotations/annotations.module.js';
import { BooksModule } from '../books/books.module.js';
import { TagsModule } from '../tags/tags.module.js';
import { ChromiumPdfRenderer } from './chromium-pdf.renderer.js';
import { ExportsController } from './exports.controller.js';
import { NotesExportService } from './notes-export.service.js';
import { PdfRenderer } from './pdf-renderer.js';

@Module({
  imports: [AnnotationsModule, BooksModule, TagsModule],
  controllers: [ExportsController],
  providers: [NotesExportService, { provide: PdfRenderer, useClass: ChromiumPdfRenderer }],
})
export class ExportsModule {}
