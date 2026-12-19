import { Injectable, NotFoundException } from '@nestjs/common';
import type { ShelfEntryDto } from '@matn/contracts';
import { BookAccessService } from '../books/book-access.service.js';
import { ShelfRepository } from './shelf.repository.js';

@Injectable()
export class ShelfService {
  constructor(
    private readonly shelf: ShelfRepository,
    private readonly access: BookAccessService,
  ) {}

  list(userId: string): Promise<ShelfEntryDto[]> {
    return this.shelf.list(userId);
  }

  async add(userId: string, bookId: string): Promise<void> {
    await this.access.requireReadable(bookId, userId);
    await this.shelf.add(userId, bookId);
  }

  async remove(userId: string, bookId: string): Promise<void> {
    if (!(await this.shelf.remove(userId, bookId))) throw notOnShelf();
  }

  async updatePosition(userId: string, bookId: string, lastPageIndex: number): Promise<void> {
    if (!(await this.shelf.updatePosition(userId, bookId, lastPageIndex))) throw notOnShelf();
  }
}

function notOnShelf(): NotFoundException {
  return new NotFoundException('This book is not on your shelf');
}
