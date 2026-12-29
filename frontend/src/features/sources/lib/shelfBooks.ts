import type { BookDto, ShelfEntryDto } from '@matn/contracts';
import { sortEntries } from '../../library/lib/shelfSearch';

/** Each book and notebook on the shelf once (it may sit in several folders), the most recently read first. */
export function shelfBooks(entries: readonly ShelfEntryDto[]): BookDto[] {
  const seen = new Set<string>();
  return sortEntries(entries, 'read').flatMap((entry) => (seen.has(entry.book.id) ? [] : (seen.add(entry.book.id), [entry.book])));
}
