import { canMoveFolder } from './folders.js';

describe('canMoveFolder', () => {
  // fiqh > hanbali > zad ; nahw
  const folders = [
    { id: 'fiqh', parentId: null },
    { id: 'hanbali', parentId: 'fiqh' },
    { id: 'zad', parentId: 'hanbali' },
    { id: 'nahw', parentId: null },
  ];

  it('allows moving to the top level or under an unrelated folder', () => {
    expect(canMoveFolder(folders, 'hanbali', null)).toBe(true);
    expect(canMoveFolder(folders, 'hanbali', 'nahw')).toBe(true);
    expect(canMoveFolder(folders, 'nahw', 'zad')).toBe(true);
  });

  it('refuses moving a folder into itself or one of its subfolders', () => {
    expect(canMoveFolder(folders, 'fiqh', 'fiqh')).toBe(false);
    expect(canMoveFolder(folders, 'fiqh', 'hanbali')).toBe(false);
    expect(canMoveFolder(folders, 'fiqh', 'zad')).toBe(false);
  });
});
