import { Injectable } from '@nestjs/common';
import type { ShamelaLibraryBookDto } from '@matn/contracts';
import { ShamelaCatalog } from './shamela-catalog.js';

/** Reading from shamela.ws: books are imported by link, so there is nothing to list. */
@Injectable()
export class NoShamelaCatalog extends ShamelaCatalog {
  readonly available = false;

  search(): Promise<ShamelaLibraryBookDto[]> {
    return Promise.resolve([]);
  }
}
