import { Injectable } from '@nestjs/common';
import type { TocEntryDto } from '@matn/contracts';
import { TocRepository } from './toc.repository.js';
import { buildTocTree } from './toc-tree.js';

@Injectable()
export class TocService {
  constructor(private readonly toc: TocRepository) {}

  async getTree(bookId: string): Promise<TocEntryDto[]> {
    return buildTocTree(await this.toc.listByBook(bookId));
  }
}
