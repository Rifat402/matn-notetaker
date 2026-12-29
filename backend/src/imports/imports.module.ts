import { Module } from '@nestjs/common';
import { BooksModule } from '../books/books.module.js';
import { ShelfModule } from '../shelf/shelf.module.js';
import { BookImportService } from './book-import.service.js';
import { ImportsController } from './imports.controller.js';

@Module({
  imports: [BooksModule, ShelfModule],
  controllers: [ImportsController],
  providers: [BookImportService],
  exports: [BookImportService],
})
export class ImportsModule {}
