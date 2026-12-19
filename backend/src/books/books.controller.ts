import { Controller, Get, Param } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  pageIndexSchema,
  type BookDto,
  type BookPageDto,
  type TocEntryDto,
  type UserDto,
} from '@matn/contracts';
import { z } from 'zod';
import { BookAccessService } from './book-access.service.js';
import { toBookPageDto } from './book-page.mapper.js';
import { BookPagesService } from './book-pages.service.js';
import { TocService } from './toc.service.js';

const bookIdSchema = z.uuid();

@Controller('books/:bookId')
export class BooksController {
  constructor(
    private readonly access: BookAccessService,
    private readonly pages: BookPagesService,
    private readonly toc: TocService,
  ) {}

  @Get()
  getBook(
    @CurrentUser() user: UserDto,
    @Param('bookId', { schema: bookIdSchema }) bookId: string,
  ): Promise<BookDto> {
    return this.access.requireReadable(bookId, user.id);
  }

  @Get('toc')
  async getToc(
    @CurrentUser() user: UserDto,
    @Param('bookId', { schema: bookIdSchema }) bookId: string,
  ): Promise<TocEntryDto[]> {
    await this.access.requireReadable(bookId, user.id);
    return this.toc.getTree(bookId);
  }

  @Get('pages/:pageIndex')
  async getPage(
    @CurrentUser() user: UserDto,
    @Param('bookId', { schema: bookIdSchema }) bookId: string,
    @Param('pageIndex', { schema: pageIndexSchema }) pageIndex: number,
  ): Promise<BookPageDto> {
    const book = await this.access.requireReadable(bookId, user.id);
    return toBookPageDto(await this.pages.getPage(book, pageIndex));
  }
}
