import { canMoveFolder, type FolderDto, type ShelfEntryDto } from '@matn/contracts';

/** Something being dragged on the shelf: one copy of a book, or a folder. */
export type DragItem = { kind: 'entry'; entry: ShelfEntryDto } | { kind: 'folder'; folder: FolderDto };

/** Where it can be dropped: a folder, or the top of the shelf (null). */
export interface DropTarget {
  folderId: string | null;
  /** Its name, for messages: a folder's name, or "My shelf". */
  name: string;
}

export type DropPlan =
  | { kind: 'move-entry'; entryId: string; folderId: string | null }
  | { kind: 'copy-entry'; bookId: string; folderId: string | null }
  | { kind: 'move-folder'; folderId: string; parentId: string | null }
  /** Dropped where it already is: nothing to do, nothing to say. */
  | { kind: 'none' }
  /** Not allowed, with the reason to show. */
  | { kind: 'refused'; reason: string };

interface ShelfState {
  entries: readonly ShelfEntryDto[];
  folders: readonly FolderDto[];
}

/**
 * What dropping an item on a target does, as in a file manager: a book moves
 * there, or with `copy` (Ctrl or Alt held) is also put there; a folder moves
 * inside the target. Each folder holds a book once, and a folder cannot go
 * inside itself.
 */
export function planDrop(item: DragItem, target: DropTarget, copy: boolean, { entries, folders }: ShelfState): DropPlan {
  if (item.kind === 'folder') {
    const { folder } = item;
    if (folder.parentId === target.folderId || folder.id === target.folderId) return { kind: 'none' };
    if (!canMoveFolder(folders, folder.id, target.folderId)) {
      return { kind: 'refused', reason: `"${folder.name}" cannot go inside one of its own folders` };
    }
    return { kind: 'move-folder', folderId: folder.id, parentId: target.folderId };
  }
  const { entry } = item;
  if (entry.folderId === target.folderId) return { kind: 'none' };
  const alreadyThere = entries.some((other) => other.book.id === entry.book.id && other.folderId === target.folderId);
  if (alreadyThere) return { kind: 'refused', reason: `"${entry.book.title}" is already in ${target.name}` };
  return copy
    ? { kind: 'copy-entry', bookId: entry.book.id, folderId: target.folderId }
    : { kind: 'move-entry', entryId: entry.id, folderId: target.folderId };
}

/** The name of the item, for announcements and the drag preview. */
export function dragItemName(item: DragItem): string {
  return item.kind === 'entry' ? item.entry.book.title : item.folder.name;
}
