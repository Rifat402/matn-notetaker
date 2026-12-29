import { Body, Controller, Post } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  createExcerptSchema,
  importManualBookSchema,
  importShamelaBookSchema,
  type BookDto,
  type CreateExcerptInput,
  type ImportManualBookInput,
  type ImportShamelaBookInput,
  type UserDto,
} from '@matn/contracts';
import { BookImportService } from './book-import.service.js';

@Controller('imports')
export class ImportsController {
  constructor(private readonly imports: BookImportService) {}

  @Post('shamela')
  importFromShamela(
    @CurrentUser() user: UserDto,
    @Body({ schema: importShamelaBookSchema }) body: ImportShamelaBookInput,
  ): Promise<BookDto> {
    return this.imports.importFromShamela(user.id, body.reference, body.folderId);
  }

  @Post('manual')
  importManual(
    @CurrentUser() user: UserDto,
    @Body({ schema: importManualBookSchema }) body: ImportManualBookInput,
  ): Promise<BookDto> {
    return this.imports.importManual(user.id, body);
  }

  /** A new book from a run of another book's pages, both ends included. */
  @Post('excerpt')
  createExcerpt(
    @CurrentUser() user: UserDto,
    @Body({ schema: createExcerptSchema }) body: CreateExcerptInput,
  ): Promise<BookDto> {
    return this.imports.createExcerpt(user.id, body);
  }
}
