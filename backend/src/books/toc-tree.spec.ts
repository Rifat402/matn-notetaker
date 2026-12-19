import type { TocEntryRow } from '../database/schema.js';
import { buildTocTree } from './toc-tree.js';

const row = (id: string, parentId: string | null, pageIndex: number): TocEntryRow => ({
  id,
  parentId,
  pageIndex,
  title: id,
  bookId: 'book',
});

describe('buildTocTree', () => {
  it('nests children under their parents in row order', () => {
    const tree = buildTocTree([row('a', null, 1), row('a1', 'a', 2), row('a2', 'a', 3), row('b', null, 9)]);
    expect(tree.map((n) => [n.id, n.children.map((c) => c.id)])).toEqual([
      ['a', ['a1', 'a2']],
      ['b', []],
    ]);
  });

  it('treats entries whose parent is missing as roots', () => {
    expect(buildTocTree([row('orphan', 'gone', 4)]).map((n) => n.id)).toEqual(['orphan']);
  });
});
