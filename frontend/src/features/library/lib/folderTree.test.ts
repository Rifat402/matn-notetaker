import { buildFolderTree, descendantIds, flattenTree, folderPath, pathLabel } from './folderTree';

const folders = [
  { id: 'fiqh', name: 'Fiqh', parentId: null },
  { id: 'hanbali', name: 'Hanbali', parentId: 'fiqh' },
  { id: 'zad', name: 'Zad', parentId: 'hanbali' },
  { id: 'nahw', name: 'Nahw', parentId: null },
  { id: 'orphan', name: 'Orphan', parentId: 'gone' },
];

describe('folder tree', () => {
  it('nests folders under their parents, in outline order', () => {
    const flat = flattenTree(buildFolderTree(folders));
    expect(flat.map((node) => [node.folder.id, node.depth])).toEqual([
      ['fiqh', 0],
      ['hanbali', 1],
      ['zad', 2],
      ['nahw', 0],
      ['orphan', 0],
    ]);
  });

  it('names a folder by its path and finds everything beneath it', () => {
    expect(folderPath(folders, 'zad').map((folder) => folder.id)).toEqual(['fiqh', 'hanbali', 'zad']);
    expect(pathLabel(folders, 'zad')).toBe('Fiqh › Hanbali › Zad');
    expect(descendantIds(folders, 'fiqh')).toEqual(new Set(['hanbali', 'zad']));
    expect(descendantIds(folders, 'nahw')).toEqual(new Set());
  });

  it('survives a loop in the data without hanging', () => {
    const looped = [
      { id: 'a', name: 'A', parentId: 'b' },
      { id: 'b', name: 'B', parentId: 'a' },
    ];
    expect(pathLabel(looped, 'a')).toBe('B › A');
    expect(descendantIds(looped, 'a')).toEqual(new Set(['b']));
    expect(flattenTree(buildFolderTree(looped))).toEqual([]);
  });
});
