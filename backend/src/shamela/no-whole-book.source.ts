import { Injectable } from '@nestjs/common';
import type { ShamelaPage } from './shamela-page.js';
import { WholeBookSource } from './whole-book-source.js';

/** Reading from shamela.ws: books are fetched page by page, as they are read. */
@Injectable()
export class NoWholeBookSource extends WholeBookSource {
  readonly enabled = false;

  fetchPages(): Promise<ShamelaPage[]> {
    return Promise.resolve([]);
  }
}
