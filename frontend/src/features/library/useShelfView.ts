import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { SHELF_SORTS, type ShelfSort } from './lib/shelfSearch';

/**
 * What the shelf shows, like a file manager: the top of the shelf (top-level
 * folders and books in no folder), one folder's contents, or every book.
 */
export type ShelfView = { kind: 'root' } | { kind: 'folder'; id: string } | { kind: 'all' };

/**
 * The view lives in the URL (?folder=<id>, ?view=all), so it survives reloads
 * and Back. So does a search of the shelf (?q=), which opening a folder ends.
 */
export function useShelfView() {
  const [params, setParams] = useSearchParams();
  const folder = params.get('folder');
  const view: ShelfView =
    params.get('view') === 'all' ? { kind: 'all' } : folder && folder !== 'none' ? { kind: 'folder', id: folder } : { kind: 'root' };
  const setView = (next: ShelfView) =>
    setParams(next.kind === 'root' ? {} : next.kind === 'all' ? { view: 'all' } : { folder: next.id });
  const query = params.get('q') ?? '';
  /** Typing replaces the history entry rather than adding one per letter. */
  const setQuery = (next: string) =>
    setParams(
      (current) => {
        const updated = new URLSearchParams(current);
        if (next) updated.set('q', next);
        else updated.delete('q');
        return updated;
      },
      { replace: true },
    );
  return { view, setView, query, setQuery };
}

const SORT_KEY = 'matn.shelfSort';

/** How the shelf orders its books, remembered on this device. */
export function useShelfSort(): [ShelfSort, (sort: ShelfSort) => void] {
  const [sort, setSort] = useState<ShelfSort>(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(SORT_KEY);
    } catch {
      // Storage can be off (private windows).
    }
    return SHELF_SORTS.some((option) => option.value === saved) ? (saved as ShelfSort) : 'added';
  });
  const choose = (next: ShelfSort) => {
    setSort(next);
    try {
      localStorage.setItem(SORT_KEY, next);
    } catch {
      // The choice then lasts only this visit.
    }
  };
  return [sort, choose];
}
