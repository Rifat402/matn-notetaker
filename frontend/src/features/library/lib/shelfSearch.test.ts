import type { FolderDto, ShelfEntryDto } from '@matn/contracts';
import { book, shelfEntry } from '../../../test/fixtures';
import { entryMatches, folderMatches, searchWords, sortEntries } from './shelfSearch';

const folders: FolderDto[] = [
  { id: 'f1', name: 'الفقه', parentId: null },
  { id: 'f2', name: 'الحنابلة', parentId: 'f1' },
];

const entry = (overrides: Partial<ShelfEntryDto> & { title?: string; author?: string | null }): ShelfEntryDto => {
  const { title = book.title, author = book.authorName, ...rest } = overrides;
  return { ...shelfEntry, book: { ...book, title, authorName: author }, ...rest };
};

describe('shelf search', () => {
  it('matches the title and author without harakat or hamza, in any order', () => {
    const zad = entry({ title: 'زَادُ المُسْتَقْنِعِ', author: 'الحَجَّاوِي' });
    expect(entryMatches(zad, folders, searchWords('المستقنع'))).toBe(true);
    expect(entryMatches(zad, folders, searchWords('حجاوي زاد'))).toBe(true);
    expect(entryMatches(zad, folders, searchWords('زاد المعاد'))).toBe(false);
  });

  it('matches the folders a book sits in', () => {
    const zad = entry({ title: 'زاد المستقنع', folderId: 'f2' });
    expect(entryMatches(zad, folders, searchWords('الفقه زاد'))).toBe(true);
    expect(entryMatches({ ...zad, folderId: null }, folders, searchWords('الفقه زاد'))).toBe(false);
  });

  it('matches folders by name, ignoring letter case', () => {
    expect(folderMatches({ ...folders[0], name: 'Hanbali Fiqh' }, searchWords('fiqh'))).toBe(true);
    expect(folderMatches(folders[1], searchWords('حنابله'))).toBe(false);
    expect(folderMatches(folders[1], searchWords('حنابلة'))).toBe(true);
  });
});

describe('sortEntries', () => {
  const a = entry({ id: 'a', title: 'ب', addedAt: '2026-01-03T00:00:00Z', lastReadAt: null });
  const b = entry({ id: 'b', title: 'أ', addedAt: '2026-01-01T00:00:00Z', lastReadAt: '2026-02-01T00:00:00Z' });
  const c = entry({ id: 'c', title: 'ج', addedAt: '2026-01-02T00:00:00Z', lastReadAt: '2026-03-01T00:00:00Z' });
  const ids = (entries: ShelfEntryDto[]) => entries.map((e) => e.id);

  it('orders by when books were added, read, or by title', () => {
    expect(ids(sortEntries([b, c, a], 'added'))).toEqual(['a', 'c', 'b']);
    expect(ids(sortEntries([a, b, c], 'read'))).toEqual(['c', 'b', 'a']);
    expect(ids(sortEntries([a, c, b], 'title'))).toEqual(['b', 'a', 'c']);
  });
});
