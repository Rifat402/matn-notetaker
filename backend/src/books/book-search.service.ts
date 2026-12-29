import { BadRequestException, Injectable } from '@nestjs/common';
import {
  BOOK_SEARCH_MAX_HITS,
  contextAround,
  findMatches,
  type BookDto,
  type BookSearchHitDto,
  type BookSearchResultDto,
} from '@matn/contracts';
import { toWordsPattern } from '../common/like-pattern.js';
import { BookPagesRepository, type BookPageRecord } from './book-pages.repository.js';

/** Pages read per search; past this the result says it was cut short. */
const MAX_PAGES = 300;

/**
 * Searches the text of one book, ignoring harakat and the letter forms
 * students type differently, like the notes search. The database narrows the
 * pages down through its trigram index; the exact matches are found here, in
 * the same way the reader finds them to highlight on the page.
 */
@Injectable()
export class BookSearchService {
  constructor(private readonly pages: BookPagesRepository) {}

  async search(book: BookDto, query: string): Promise<BookSearchResultDto> {
    if (book.source === 'notebook') throw new BadRequestException('A notebook has no pages to search');
    const [candidates, storedPages] = await Promise.all([
      this.pages.searchCandidates(book.id, toWordsPattern(query), MAX_PAGES + 1),
      this.pages.countStored(book.id),
    ]);
    const hits: BookSearchHitDto[] = [];
    let truncated = candidates.length > MAX_PAGES;
    for (const page of candidates.slice(0, MAX_PAGES)) {
      const room = BOOK_SEARCH_MAX_HITS - hits.length;
      const found = [...hitsIn(page, 'body', query), ...hitsIn(page, 'footnotes', query)];
      hits.push(...found.slice(0, room));
      if (found.length > room) {
        truncated = true;
        break;
      }
    }
    return { hits, truncated, storedPages, pageCount: book.pageCount };
  }
}

function hitsIn(page: BookPageRecord, part: BookSearchHitDto['part'], query: string): BookSearchHitDto[] {
  const text = part === 'body' ? page.body : page.footnotes;
  if (!text) return [];
  // One more than the cap tells the caller there was more.
  return findMatches(text, query, BOOK_SEARCH_MAX_HITS + 1).map((match, ordinal) => ({
    pageIndex: page.pageIndex,
    volume: page.volume,
    printedPage: page.printedPage,
    part,
    ordinal,
    ...contextAround(text, match),
  }));
}
