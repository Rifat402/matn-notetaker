import { normalizeArabic, type FolderDto, type ShelfEntryDto } from '@matn/contracts';
import { pathLabel } from './folderTree';

/** How books are ordered on the shelf. */
export type ShelfSort = 'added' | 'read' | 'title';

export const SHELF_SORTS: { value: ShelfSort; label: string }[] = [
  { value: 'added', label: 'Recently added' },
  { value: 'read', label: 'Recently read' },
  { value: 'title', label: 'Title' },
];

/** Folds text for matching what students type: no harakat, one alef, lower case. */
const fold = (text: string) => normalizeArabic(text).toLowerCase();

/** The words of a shelf search, folded; empty when there is nothing to search for. */
export function searchWords(query: string): string[] {
  return fold(query).split(/\s+/).filter(Boolean);
}

/** Every word appears in the haystacks somewhere, in any order. */
function matchesAll(words: readonly string[], haystacks: readonly (string | null)[]): boolean {
  const text = fold(haystacks.filter(Boolean).join(' '));
  return words.every((word) => text.includes(word));
}

/** A book matches by its title or author. */
export function bookMatches(book: { title: string; authorName: string | null }, words: readonly string[]): boolean {
  return matchesAll(words, [book.title, book.authorName]);
}

/** A book matches by its title, its author, or the folders it sits in ("fiqh zad"). */
export function entryMatches(entry: ShelfEntryDto, folders: readonly FolderDto[], words: readonly string[]): boolean {
  const location = entry.folderId ? pathLabel(folders, entry.folderId) : null;
  return matchesAll(words, [entry.book.title, entry.book.authorName, location]);
}

export function folderMatches(folder: FolderDto, words: readonly string[]): boolean {
  return matchesAll(words, [folder.name]);
}

const byTitle = new Intl.Collator(['ar', 'en'], { sensitivity: 'base', numeric: true });

/**
 * Books in the chosen order. Recently read puts books never opened last, in
 * the order they were added; ties fall back to the title.
 */
export function sortEntries(entries: readonly ShelfEntryDto[], sort: ShelfSort): ShelfEntryDto[] {
  const title = (a: ShelfEntryDto, b: ShelfEntryDto) => byTitle.compare(a.book.title, b.book.title);
  const added = (a: ShelfEntryDto, b: ShelfEntryDto) => b.addedAt.localeCompare(a.addedAt) || title(a, b);
  const read = (a: ShelfEntryDto, b: ShelfEntryDto) => {
    if (a.lastReadAt && b.lastReadAt) return b.lastReadAt.localeCompare(a.lastReadAt) || title(a, b);
    if (a.lastReadAt || b.lastReadAt) return a.lastReadAt ? -1 : 1;
    return added(a, b);
  };
  const compare = sort === 'title' ? title : sort === 'read' ? read : added;
  return [...entries].sort(compare);
}

export function sortFolders<T extends FolderDto>(folders: readonly T[]): T[] {
  return [...folders].sort((a, b) => byTitle.compare(a.name, b.name));
}
