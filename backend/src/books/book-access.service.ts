import { Injectable, NotFoundException } from '@nestjs/common';
import type { BookDto } from '@matn/contracts';
import { BooksRepository } from './books.repository.js';

@Injectable()
export class BookAccessService {
  constructor(private readonly books: BooksRepository) {}

  /** The book, or 404 when it does not exist or belongs to someone else. */
  async requireReadable(bookId: string, userId: string): Promise<BookDto> {
    const book = await this.books.findReadable(bookId, userId);
    if (!book) throw new NotFoundException('Book not found');
    return book;
  }
}
