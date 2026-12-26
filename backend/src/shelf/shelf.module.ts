import { Module } from '@nestjs/common';
import { BooksModule } from '../books/books.module.js';
import { FoldersModule } from '../folders/folders.module.js';
import { ShelfController } from './shelf.controller.js';
import { ShelfRepository } from './shelf.repository.js';
import { ShelfService } from './shelf.service.js';

@Module({
  imports: [BooksModule, FoldersModule],
  controllers: [ShelfController],
  providers: [ShelfRepository, ShelfService],
  exports: [ShelfService],
})
export class ShelfModule {}
