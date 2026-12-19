import { Module } from '@nestjs/common';
import { BooksModule } from '../books/books.module.js';
import { ShelfController } from './shelf.controller.js';
import { ShelfRepository } from './shelf.repository.js';
import { ShelfService } from './shelf.service.js';

@Module({
  imports: [BooksModule],
  controllers: [ShelfController],
  providers: [ShelfRepository, ShelfService],
  exports: [ShelfService],
})
export class ShelfModule {}
