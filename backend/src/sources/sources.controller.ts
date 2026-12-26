import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  sourceCollectionSchema,
  sourceLookupQuerySchema,
  sourceSearchQuerySchema,
  type SourceCollection,
  type SourceItemDto,
  type SourceLookupQuery,
  type SourceSearchQuery,
} from '@matn/contracts';
import { SourcesService } from './sources.service.js';

/** Finding ayat and ahadith to quote in a note. Open to any signed-in student. */
@Controller('sources/:collection')
export class SourcesController {
  constructor(private readonly sources: SourcesService) {}

  @Get('lookup')
  lookup(
    @Param('collection', { schema: sourceCollectionSchema }) collection: SourceCollection,
    @Query({ schema: sourceLookupQuerySchema }) query: SourceLookupQuery,
  ): Promise<SourceItemDto[]> {
    return this.sources.lookup(collection, query.ref);
  }

  @Get('search')
  search(
    @Param('collection', { schema: sourceCollectionSchema }) collection: SourceCollection,
    @Query({ schema: sourceSearchQuerySchema }) query: SourceSearchQuery,
  ): Promise<SourceItemDto[]> {
    return this.sources.search(collection, query.q);
  }
}
