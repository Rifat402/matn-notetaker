import { Injectable } from '@nestjs/common';
import { LibraryReaderClient } from './library-reader.client.js';
import type { ShamelaPage } from './shamela-page.js';
import { ShamelaGateway } from './shamela.gateway.js';

/** Reads pages from the student's own Shamela 4 library instead of shamela.ws. */
@Injectable()
export class LocalShamelaGateway extends ShamelaGateway {
  constructor(private readonly reader: LibraryReaderClient) {
    super();
  }

  fetchPage(shamelaBookId: number, pageIndex: number): Promise<ShamelaPage> {
    return this.reader.fetchPage(shamelaBookId, pageIndex);
  }
}
