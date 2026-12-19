import type { ShamelaLibraryBookDto } from '@matn/contracts';
import { ShamelaCatalog } from '../../src/shamela/shamela-catalog.js';

/** A local library with configurable books; starts unavailable, like a web-only server. */
export class FakeShamelaCatalog extends ShamelaCatalog {
  available = false;
  readonly queries: string[] = [];
  private books: ShamelaLibraryBookDto[] = [];

  useLibrary(books: ShamelaLibraryBookDto[]): void {
    this.available = true;
    this.books = books;
  }

  search(query: string): Promise<ShamelaLibraryBookDto[]> {
    this.queries.push(query);
    return Promise.resolve(this.books.filter((book) => book.title.includes(query)));
  }
}
