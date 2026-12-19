import { Controller, Get, Query, StreamableFile } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Throttle } from '@nestjs/throttler';
import { exportQuerySchema, type ExportQuery, type UserDto } from '@matn/contracts';
import { EXPORT_THROTTLE } from '../rate-limit/route-throttles.js';
import { NotesExportService } from './notes-export.service.js';

@Controller('exports')
export class ExportsController {
  constructor(private readonly exportsService: NotesExportService) {}

  /** Rendering is expensive, so each student gets a handful per minute. */
  @Throttle(EXPORT_THROTTLE)
  @Get('notes.pdf')
  async notesPdf(
    @CurrentUser() user: UserDto,
    @Query({ schema: exportQuerySchema }) query: ExportQuery,
  ): Promise<StreamableFile> {
    const pdf = await this.exportsService.exportPdf(user, query);
    const date = new Date().toISOString().slice(0, 10);
    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: `attachment; filename="matn-notes-${date}.pdf"`,
      length: pdf.byteLength,
    });
  }
}
