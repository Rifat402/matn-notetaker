import { Injectable } from '@nestjs/common';
import { ShamelaHttpClient } from './shamela-http.client.js';
import type { ShamelaPage } from './shamela-page.js';
import { parseShamelaPage } from './shamela-page.parser.js';
import { ShamelaGateway } from './shamela.gateway.js';

@Injectable()
export class HttpShamelaGateway extends ShamelaGateway {
  constructor(private readonly client: ShamelaHttpClient) {
    super();
  }

  async fetchPage(shamelaBookId: number, pageIndex: number): Promise<ShamelaPage> {
    const html = await this.client.fetchPageHtml(shamelaBookId, pageIndex);
    return parseShamelaPage(html, shamelaBookId, pageIndex);
  }
}
