import { Controller, Get, Param, Query } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import {
  bookSearchQuerySchema,
  pageIndexSchema,
  type BookSearchQuery,
  type BookSearchResultDto,
  type BookDto,
  type BookPageDto,
  type TocEntryDto,
  type UserDto,
} from '@matn/contracts';
import { z } from 'zod';
import { BookAccessService } from './book-access.service.js';
import { toBookPageDto } from './book-page.mapper.js';
import { BookPagesService } from './book-pages.service.js';
import { BookSearchService } from './book-search.service.js';
import { TocService } from './toc.service.js';

const bookIdSchema = z.uuid();

@Controller('books/:bookId')
export class BooksController {
  constructor(
    private readonly access: BookAccessService,
    private readonly pages: BookPagesService,
    private readonly toc: TocService,
    private readonly searcher: BookSearchService,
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

  /** Where words occur in the book's stored pages, harakat ignored. */
  @Get('search')
  async search(
    @CurrentUser() user: UserDto,
    @Param('bookId', { schema: bookIdSchema }) bookId: string,
    @Query({ schema: bookSearchQuerySchema }) query: BookSearchQuery,
  ): Promise<BookSearchResultDto> {
    const book = await this.access.requireReadable(bookId, user.id);
    return this.searcher.search(book, query.q);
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
