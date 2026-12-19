import type { TocEntryDto } from '@matn/contracts';
import type { TocEntryRow } from '../database/schema.js';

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
