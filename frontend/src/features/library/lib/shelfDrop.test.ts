import type { FolderDto, ShelfEntryDto } from '@matn/contracts';
import { describe, expect, it } from 'vitest';
import { shelfEntry } from '../../../test/fixtures';
import { planDrop, type DropTarget } from './shelfDrop';

const fiqh: FolderDto = { id: 'f1', name: 'الفقه', parentId: null };
const hanbali: FolderDto = { id: 'f2', name: 'الحنبلي', parentId: 'f1' };
const nahw: FolderDto = { id: 'f3', name: 'النحو', parentId: null };
const folders = [fiqh, hanbali, nahw];
const loose: ShelfEntryDto = { ...shelfEntry, id: 'e1', folderId: null };
const inNahw: ShelfEntryDto = { ...shelfEntry, id: 'e2', folderId: nahw.id };
const state = { entries: [loose, inNahw], folders };
const into = (folder: FolderDto | null): DropTarget => ({ folderId: folder?.id ?? null, name: folder?.name ?? 'My shelf' });

describe('planDrop', () => {
  it('moves a book, or with copy puts it in a second place', () => {
    expect(planDrop({ kind: 'entry', entry: loose }, into(fiqh), false, state)).toEqual({ kind: 'move-entry', entryId: 'e1', folderId: 'f1' });
    expect(planDrop({ kind: 'entry', entry: inNahw }, into(null), true, { ...state, entries: [inNahw] })).toEqual({
      kind: 'copy-entry',
      bookId: shelfEntry.book.id,
      folderId: null,
    });
  });

  it('keeps one copy of a book per folder', () => {
    expect(planDrop({ kind: 'entry', entry: loose }, into(nahw), false, state)).toEqual({
      kind: 'refused',
      reason: `"${shelfEntry.book.title}" is already in النحو`,
    });
    expect(planDrop({ kind: 'entry', entry: loose }, into(null), true, state)).toEqual({ kind: 'none' });
  });

  it('moves folders, but never inside themselves', () => {
    expect(planDrop({ kind: 'folder', folder: nahw }, into(fiqh), false, state)).toEqual({ kind: 'move-folder', folderId: 'f3', parentId: 'f1' });
    expect(planDrop({ kind: 'folder', folder: hanbali }, into(null), false, state)).toEqual({ kind: 'move-folder', folderId: 'f2', parentId: null });
    expect(planDrop({ kind: 'folder', folder: fiqh }, into(hanbali), false, state)).toMatchObject({ kind: 'refused' });
    expect(planDrop({ kind: 'folder', folder: fiqh }, into(fiqh), false, state)).toEqual({ kind: 'none' });
    expect(planDrop({ kind: 'folder', folder: hanbali }, into(fiqh), false, state)).toEqual({ kind: 'none' });
  });
});
