import { Controller, Get, Query } from '@nestjs/common';
import {
  shamelaLibraryQuerySchema,
  type ShamelaLibraryQuery,
  type ShamelaLibrarySearchDto,
} from '@matn/contracts';
import { ShamelaCatalog } from './shamela-catalog.js';

@Controller('shamela/library')
export class ShamelaLibraryController {
  constructor(private readonly catalog: ShamelaCatalog) {}

  /** Searches the downloaded books of the local Shamela library, if the server has one. */
  @Get()
  async search(@Query({ schema: shamelaLibraryQuerySchema }) query: ShamelaLibraryQuery): Promise<ShamelaLibrarySearchDto> {
    if (!this.catalog.available) return { available: false, items: [] };
    return { available: true, items: await this.catalog.search(query.q) };
  }
}
