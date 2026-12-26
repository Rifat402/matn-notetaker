import { useDndContext, useDraggable, useDroppable } from '@dnd-kit/core';
import type { FolderDto, ShelfEntryDto } from '@matn/contracts';
import { createContext, useContext } from 'react';
import { planDrop, type DragItem, type DropTarget } from './lib/shelfDrop';

/** What drop targets need to judge a drag: the shelf, and whether Ctrl or Alt (copy) is held. */
export interface ShelfDragState {
  entries: readonly ShelfEntryDto[];
  folders: readonly FolderDto[];
  copy: boolean;
}

export const ShelfDragContext = createContext<ShelfDragState>({ entries: [], folders: [], copy: false });

export interface DragData {
  item: DragItem;
}

export interface DropData {
  target: DropTarget;
}

/**
 * Makes an element draggable as a book copy or a folder. `place` keeps ids
 * unique when one folder is draggable in two places (the tree and a tile).
 */
export function useShelfDraggable(item: DragItem, place: string) {
  const id = item.kind === 'entry' ? `entry:${item.entry.id}` : `folder:${item.folder.id}:${place}`;
  const { setNodeRef, listeners, isDragging } = useDraggable({ id, data: { item } satisfies DragData });
  return { setNodeRef, listeners, isDragging };
}

/** How a drop target looks while something is dragged over it. */
export type DropState = 'idle' | 'allowed' | 'refused';

/** Makes an element a place to drop books and folders: a folder, or the top of the shelf. */
export function useShelfDropTarget(target: DropTarget, place: string) {
  const { setNodeRef, isOver } = useDroppable({ id: `drop:${target.folderId ?? 'root'}:${place}`, data: { target } satisfies DropData });
  const { active } = useDndContext();
  const state = useContext(ShelfDragContext);
  const item = (active?.data.current as DragData | undefined)?.item;
  let dropState: DropState = 'idle';
  if (isOver && item) {
    const plan = planDrop(item, target, state.copy, state);
    dropState = plan.kind === 'refused' ? 'refused' : plan.kind === 'none' ? 'idle' : 'allowed';
  }
  return { setNodeRef, dropState };
}
