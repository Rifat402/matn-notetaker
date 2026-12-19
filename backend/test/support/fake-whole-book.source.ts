import type { ShamelaPage } from '../../src/shamela/shamela-page.js';
import { WholeBookSource } from '../../src/shamela/whole-book-source.js';
import type { FakeShamelaGateway } from './fake-shamela.gateway.js';

/** Whole books from the fake Shamela's books; disabled until a test turns it on, like a web-only server. */
export class FakeWholeBookSource extends WholeBookSource {
  enabled = false;

  constructor(private readonly shamela: FakeShamelaGateway) {
    super();
  }

  async fetchPages(shamelaBookId: number, from: number, count: number): Promise<ShamelaPage[]> {
    const first = await this.shamela.fetchPage(shamelaBookId, from);
    const pages = [first];
    for (let index = from + 1; index < from + count && index <= first.pageCount; index++) {
      pages.push(await this.shamela.fetchPage(shamelaBookId, index));
    }
    return pages;
  }
}
