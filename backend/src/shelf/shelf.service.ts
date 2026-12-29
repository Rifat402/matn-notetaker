import { Injectable, NotFoundException } from '@nestjs/common';
import type { ShelfEntryDto } from '@matn/contracts';
import { BookAccessService } from '../books/book-access.service.js';
import { FoldersService } from '../folders/folders.service.js';
import { ShelfRepository } from './shelf.repository.js';

@Injectable()
export class ShelfService {
  constructor(
    private readonly shelf: ShelfRepository,
    private readonly access: BookAccessService,
    private readonly folders: FoldersService,
  ) {}

  list(userId: string): Promise<ShelfEntryDto[]> {
    return this.shelf.list(userId);
  }

  /** Makes sure the book is on the shelf somewhere; a book already in a folder is left where it is. */
  async add(userId: string, bookId: string): Promise<void> {
    await this.access.requireReadable(bookId, userId);
    await this.shelf.ensureOnShelf(userId, bookId);
  }

  /**
   * Puts the book in a particular place, as an import does into the folder the
   * student is looking at. Already there is fine: that is where they want it.
   */
  async place(userId: string, bookId: string, folderId: string | null): Promise<void> {
    await this.access.requireReadable(bookId, userId);
    if (folderId) await this.folders.assertOwned(userId, folderId);
    await this.shelf.placeEntry(userId, bookId, folderId);
  }

  /** Gives the book another place: each folder (and the loose shelf) holds it at most once. */
  async addEntry(userId: string, bookId: string, folderId: string | null): Promise<{ id: string }> {
    await this.access.requireReadable(bookId, userId);
    if (folderId) await this.folders.assertOwned(userId, folderId);
    return { id: await this.shelf.addEntry(userId, bookId, folderId) };
  }

  async moveEntry(userId: string, entryId: string, folderId: string | null): Promise<void> {
    if (folderId) await this.folders.assertOwned(userId, folderId);
    if (!(await this.shelf.moveEntry(userId, entryId, folderId))) throw entryNotFound();
  }

  /** Takes one place off the shelf; a notebook's last place takes the notebook with it. */
  async removeEntry(userId: string, entryId: string): Promise<void> {
    const bookId = await this.shelf.removeEntry(userId, entryId);
    if (!bookId) throw entryNotFound();
    await this.shelf.deleteNotebookIfUnshelved(userId, bookId);
  }

  /** Takes a book out of every folder; for a notebook, that deletes it. */
  async remove(userId: string, bookId: string): Promise<void> {
    if (!(await this.shelf.removeBook(userId, bookId))) throw notOnShelf();
    await this.shelf.deleteNotebookIfUnshelved(userId, bookId);
  }

  async updatePosition(userId: string, bookId: string, lastPageIndex: number): Promise<void> {
    if (!(await this.shelf.isOnShelf(userId, bookId))) throw notOnShelf();
    await this.shelf.savePosition(userId, bookId, lastPageIndex);
  }
}

function notOnShelf(): NotFoundException {
  return new NotFoundException('This book is not on your shelf');
}

function entryNotFound(): NotFoundException {
  return new NotFoundException('This place on your shelf no longer exists');
}
