import type { BookPageDto } from '@matn/contracts';
import type { BookPageRecord } from './book-pages.repository.js';

export function toBookPageDto({ id: _id, ...page }: BookPageRecord): BookPageDto {
  return page;
}
