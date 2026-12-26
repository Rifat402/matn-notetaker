import { BadRequestException, Injectable } from '@nestjs/common';
import { parseSourceReference, type SourceCollection, type SourceItemDto } from '@matn/contracts';
import { SourcesRepository } from './sources.repository.js';

@Injectable()
export class SourcesService {
  constructor(private readonly sources: SourcesRepository) {}

  /** The ayah or hadith a reference such as "2:255", "1234" or "٤٠٢٫٢" names; empty when there is none. */
  lookup(collection: SourceCollection, ref: string): Promise<SourceItemDto[]> {
    const reference = parseSourceReference(collection, ref);
    if (!reference) {
      throw new BadRequestException(
        collection === 'quran' ? 'Write the ayah as surah:ayah, e.g. 2:255' : 'Write the hadith as a number, e.g. 1234 or 402.2',
      );
    }
    if (reference.kind === 'ayah') return this.sources.findAyah(reference.surah, reference.ayah);
    if (collection === 'quran') throw new Error('unreachable: hadith reference for the Quran');
    return this.sources.findHadith(collection, reference.number, reference.variant);
  }

  search(collection: SourceCollection, query: string): Promise<SourceItemDto[]> {
    return collection === 'quran' ? this.sources.searchAyat(query) : this.sources.searchHadiths(collection, query);
  }
}
