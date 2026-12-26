import { useSearchParams } from 'react-router';

/**
 * What the shelf shows, like a file manager: the top of the shelf (top-level
 * folders and books in no folder), one folder's contents, or every book.
 */
export type ShelfView = { kind: 'root' } | { kind: 'folder'; id: string } | { kind: 'all' };

/** The view lives in the URL (?folder=<id>, ?view=all), so it survives reloads and Back. */
export function useShelfView(): [ShelfView, (view: ShelfView) => void] {
  const [params, setParams] = useSearchParams();
  const folder = params.get('folder');
  const view: ShelfView =
    params.get('view') === 'all' ? { kind: 'all' } : folder && folder !== 'none' ? { kind: 'folder', id: folder } : { kind: 'root' };
  const setView = (next: ShelfView) =>
    setParams(next.kind === 'root' ? {} : next.kind === 'all' ? { view: 'all' } : { folder: next.id });
  return [view, setView];
}
