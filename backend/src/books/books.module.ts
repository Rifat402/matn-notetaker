import { Module } from '@nestjs/common';
import { ShamelaModule } from '../shamela/shamela.module.js';
import { AuthorsRepository } from './authors.repository.js';
import { BookAccessService } from './book-access.service.js';
import { BookCopyService } from './book-copy.service.js';
import { BookPagesRepository } from './book-pages.repository.js';
import { BookPagesService } from './book-pages.service.js';
import { BookSearchService } from './book-search.service.js';
import { BooksController } from './books.controller.js';
import { BooksRepository } from './books.repository.js';
import { ShamelaPageStore } from './shamela-page-store.service.js';
import { TocRepository } from './toc.repository.js';
import { TocService } from './toc.service.js';

@Module({
  imports: [ShamelaModule],
  controllers: [BooksController],
  providers: [
    AuthorsRepository,
    BooksRepository,
    BookPagesRepository,
    TocRepository,
    BookAccessService,
    BookCopyService,
    BookPagesService,
    BookSearchService,
    ShamelaPageStore,
    TocService,
  ],
  exports: [
    AuthorsRepository,
    BooksRepository,
    BookAccessService,
    BookCopyService,
    BookPagesService,
    ShamelaPageStore,
    ShamelaModule,
  ],
})
export class BooksModule {}
