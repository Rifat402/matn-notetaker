import { Injectable } from '@nestjs/common';
import type { ShamelaLibraryBookDto } from '@matn/contracts';
import { LibraryReaderClient } from './library-reader.client.js';
import { ShamelaCatalog } from './shamela-catalog.js';

/** The books downloaded in the local Shamela library. */
@Injectable()
export class LocalShamelaCatalog extends ShamelaCatalog {
  readonly available = true;

  constructor(private readonly reader: LibraryReaderClient) {
    super();
  }

  search(query: string): Promise<ShamelaLibraryBookDto[]> {
    return this.reader.searchBooks(query);
  }
}
