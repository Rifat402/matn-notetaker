import type { TocEntryDto } from '@matn/contracts';
import type { TocEntryRow } from '../database/schema.js';

/**
 * The entries of a source book's contents that fall in a run of its pages,
 * renumbered from that run's first page. An entry whose parent falls outside
 * the run moves to the top.
 */
export function excerptTocRows(
  rows: readonly TocEntryRow[],
  { firstPage, pageCount }: { firstPage: number; pageCount: number },
): TocEntryRow[] {
  const lastPage = firstPage + pageCount - 1;
  return rows
    .filter((row) => row.pageIndex >= firstPage && row.pageIndex <= lastPage)
    .map((row) => ({ ...row, pageIndex: row.pageIndex - firstPage + 1 }));
}

/** Nests flat rows under their parents, keeping the order the rows came in. */
export function buildTocTree(rows: readonly TocEntryRow[]): TocEntryDto[] {
  const nodes = new Map<string, TocEntryDto>(
    rows.map((row) => [row.id, { id: row.id, title: row.title, pageIndex: row.pageIndex, children: [] }]),
  );
  const roots: TocEntryDto[] = [];
  for (const row of rows) {
    const node = nodes.get(row.id)!;
    const parent = row.parentId ? nodes.get(row.parentId) : undefined;
    (parent ? parent.children : roots).push(node);
  }
  return roots;
}
