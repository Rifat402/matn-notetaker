import { Controller, Get, Param, Query, StreamableFile } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { exportQuerySchema, type ExportQuery, type UserDto } from '@matn/contracts';
import { z } from 'zod';
import { EXPORT_THROTTLE } from '../rate-limit/route-throttles.js';
import { NotebookExportService } from './notebook-export.service.js';
import { NotesExportService } from './notes-export.service.js';

const notebookIdSchema = z.uuid();

@Controller('exports')
export class ExportsController {
  constructor(
    private readonly exportsService: NotesExportService,
    private readonly notebookExports: NotebookExportService,
  ) {}

  /** Rendering is expensive, so each student gets a handful per minute. */
  @Throttle(EXPORT_THROTTLE)
  @Get('notes.pdf')
  async notesPdf(
    @CurrentUser() user: UserDto,
    @Query({ schema: exportQuerySchema }) query: ExportQuery,
  ): Promise<StreamableFile> {
    return pdfFile(await this.exportsService.exportPdf(user, query), 'matn-notes');
  }

  @Throttle(EXPORT_THROTTLE)
  @Get('notebooks/:notebookId')
  async notebookPdf(
    @CurrentUser() user: UserDto,
    @Param('notebookId', { schema: notebookIdSchema }) notebookId: string,
  ): Promise<StreamableFile> {
    return pdfFile(await this.notebookExports.exportPdf(user, notebookId), 'matn-notebook');
  }
}

function pdfFile(pdf: Uint8Array, name: string): StreamableFile {
  const date = new Date().toISOString().slice(0, 10);
  return new StreamableFile(pdf, {
    type: 'application/pdf',
    disposition: `attachment; filename="${name}-${date}.pdf"`,
    length: pdf.byteLength,
  });
}
