import { Injectable } from '@nestjs/common';
import { LibraryReaderClient } from './library-reader.client.js';
import type { ShamelaPage } from './shamela-page.js';
import { WholeBookSource } from './whole-book-source.js';

/** Whole books from the local Shamela library. */
@Injectable()
export class LocalWholeBookSource extends WholeBookSource {
  readonly enabled = true;

  constructor(private readonly reader: LibraryReaderClient) {
    super();
  }

  fetchPages(shamelaBookId: number, from: number, count: number): Promise<ShamelaPage[]> {
    return this.reader.fetchPages(shamelaBookId, from, count);
  }
}
